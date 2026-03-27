import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createHmac, randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';

import { User, UserDocument } from '../auth/schemas/user.schema';
import { MatchStatus } from '../match/schemas/match.schema';
import { MatchService } from '../match/match.service';
import { CreateMatchUnlockPaymentDto } from './dto/create-match-unlock-payment.dto';
import {
  PaymentPurpose,
  PaymentStatus,
  PaymentTransaction,
  PaymentTransactionDocument,
} from './schemas/payment-transaction.schema';

interface RazorpayPaymentLinkResponse {
  id: string;
  short_url: string;
  expire_by?: number;
}

interface PaymentStatusView {
  paymentId: string;
  purpose: PaymentPurpose;
  status: PaymentStatus;
  amountPaise: number;
  currency: string;
  paymentUrl?: string;
  matchId?: string;
  expiresAt?: string;
  paidAt?: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly configService: ConfigService,
    private readonly matchService: MatchService,
    @InjectModel(PaymentTransaction.name)
    private readonly paymentModel: Model<PaymentTransactionDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async createMatchUnlockPaymentLink(
    userId: string,
    dto: CreateMatchUnlockPaymentDto,
  ): Promise<PaymentStatusView> {
    const keyId = this.configService.get<string>('RAZORPAY_KEY_ID');
    const keySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET');
    if (!keyId || !keySecret) {
      throw new BadRequestException(
        'Payment gateway is not configured. Set Razorpay credentials in environment.',
      );
    }

    const match = await this.matchService.getMatchOrThrow(dto.matchId);
    const participant =
      String(match.userAId) === userId || String(match.userBId) === userId;
    if (!participant) throw new UnauthorizedException('Match access denied');
    if (match.chatUnlocked) {
      throw new BadRequestException('Chat is already unlocked for this match.');
    }
    if (
      match.status === MatchStatus.EXPIRED ||
      match.status === MatchStatus.UNMATCHED
    ) {
      throw new BadRequestException('This match cannot be unlocked.');
    }

    const existing = await this.paymentModel.findOne({
      userId: new Types.ObjectId(userId),
      matchId: new Types.ObjectId(dto.matchId),
      purpose: PaymentPurpose.MATCH_UNLOCK,
      status: PaymentStatus.CREATED,
      expiresAt: { $gt: new Date() },
    });
    if (existing?.paymentLinkUrl) return this.toView(existing);

    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const amountPaise = this.configService.get<number>(
      'MATCH_UNLOCK_AMOUNT_PAISE',
      2000,
    );
    const receiptId = `zenvy-match-${randomUUID().slice(0, 16)}`;
    const idempotencyKey =
      dto.idempotencyKey?.trim() ||
      `match:${dto.matchId}:${Date.now()}:${randomUUID().slice(0, 8)}`;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const link = await this.createRazorpayPaymentLink({
      keyId,
      keySecret,
      amountPaise,
      currency: 'INR',
      receiptId,
      description: 'Zenvy match unlock',
      customerEmail: user.email,
      customerPhone: user.phone,
      userId,
      matchId: dto.matchId,
      expiresAt,
    });

    const saved = await this.paymentModel.create({
      userId: new Types.ObjectId(userId),
      matchId: new Types.ObjectId(dto.matchId),
      purpose: PaymentPurpose.MATCH_UNLOCK,
      amountPaise,
      currency: 'INR',
      idempotencyKey,
      receiptId,
      providerLinkId: link.id,
      paymentLinkUrl: link.short_url,
      status: PaymentStatus.CREATED,
      metadata: {
        provider: 'razorpay',
      },
      expiresAt:
        link.expire_by && Number.isFinite(link.expire_by)
          ? new Date(link.expire_by * 1000)
          : expiresAt,
    });

    return this.toView(saved);
  }

  async getPaymentStatus(
    userId: string,
    paymentId: string,
  ): Promise<PaymentStatusView> {
    const payment = await this.paymentModel.findOne({
      _id: new Types.ObjectId(paymentId),
      userId: new Types.ObjectId(userId),
    });
    if (!payment) throw new NotFoundException('Payment not found');
    return this.toView(payment);
  }

  async processWebhook(
    signature: string | undefined,
    rawBody: Buffer | undefined,
    body: unknown,
  ): Promise<{ ok: boolean }> {
    const webhookSecret = this.configService.get<string>(
      'RAZORPAY_WEBHOOK_SECRET',
    );
    if (!webhookSecret) {
      throw new BadRequestException('Webhook secret is not configured');
    }
    if (!signature || !rawBody) {
      throw new UnauthorizedException('Missing webhook signature');
    }

    const expected = createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');
    if (expected !== signature) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const payload = body as {
      event?: string;
      payload?: Record<string, unknown>;
      created_at?: number;
      account_id?: string;
    };
    const eventName = payload.event || '';
    const eventId = `${payload.account_id || 'account'}:${
      payload.created_at || Date.now()
    }:${eventName}`;

    if (eventName === 'payment_link.paid') {
      const entity = (
        payload.payload?.payment_link as
          | { entity?: Record<string, unknown> }
          | undefined
      )?.entity;
      const linkId = this.extractString(entity?.id);
      if (!linkId) return { ok: true };

      const payment = await this.paymentModel.findOne({
        providerLinkId: linkId,
      });
      if (!payment) return { ok: true };
      if (payment.webhookEventIds.includes(eventId)) return { ok: true };

      payment.webhookEventIds = [...payment.webhookEventIds, eventId].slice(
        -40,
      );
      payment.webhookVerified = true;
      payment.status = PaymentStatus.PAID;
      payment.providerPaymentId = this.extractString(entity?.payment_id);
      payment.paidAt = new Date();
      await payment.save();
      await this.applyPaidPayment(payment);
      return { ok: true };
    }

    if (eventName === 'payment_link.expired') {
      const entity = (
        payload.payload?.payment_link as
          | { entity?: Record<string, unknown> }
          | undefined
      )?.entity;
      const linkId = this.extractString(entity?.id);
      if (!linkId) return { ok: true };
      await this.paymentModel.findOneAndUpdate(
        { providerLinkId: linkId, status: PaymentStatus.CREATED },
        { status: PaymentStatus.EXPIRED },
      );
      return { ok: true };
    }

    if (eventName === 'payment.failed') {
      const entity = (
        payload.payload?.payment as
          | { entity?: Record<string, unknown> }
          | undefined
      )?.entity;
      const paymentId = this.extractString(entity?.id);
      if (!paymentId) return { ok: true };

      await this.paymentModel.findOneAndUpdate(
        { providerPaymentId: paymentId },
        {
          status: PaymentStatus.FAILED,
        },
      );
      return { ok: true };
    }

    return { ok: true };
  }

  private async applyPaidPayment(
    payment: PaymentTransactionDocument,
  ): Promise<void> {
    if (payment.applied) return;

    if (
      payment.purpose === PaymentPurpose.MATCH_UNLOCK &&
      payment.matchId &&
      payment.status === PaymentStatus.PAID
    ) {
      await this.matchService.unlockFromPayment(
        String(payment.userId),
        String(payment.matchId),
      );
    }

    payment.applied = true;
    await payment.save();
  }

  private async createRazorpayPaymentLink(params: {
    keyId: string;
    keySecret: string;
    amountPaise: number;
    currency: string;
    receiptId: string;
    description: string;
    customerEmail: string;
    customerPhone: string;
    userId: string;
    matchId: string;
    expiresAt: Date;
  }): Promise<RazorpayPaymentLinkResponse> {
    const callbackUrl = this.configService.get<string>('RAZORPAY_CALLBACK_URL');
    const basicAuth = Buffer.from(
      `${params.keyId}:${params.keySecret}`,
      'utf8',
    ).toString('base64');

    const response = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: params.amountPaise,
        currency: params.currency,
        accept_partial: false,
        reference_id: params.receiptId,
        description: params.description,
        customer: {
          email: params.customerEmail,
          contact: params.customerPhone.replace(/[^0-9]/g, ''),
        },
        notify: {
          sms: true,
          email: true,
        },
        ...(callbackUrl
          ? {
              callback_url: callbackUrl,
              callback_method: 'get',
            }
          : {}),
        expire_by: Math.floor(params.expiresAt.getTime() / 1000),
        notes: {
          zenvy_user_id: params.userId,
          zenvy_match_id: params.matchId,
          zenvy_purpose: PaymentPurpose.MATCH_UNLOCK,
        },
      }),
    });

    if (!response.ok) {
      const errorPayload = await response.text();
      throw new BadRequestException(
        `Unable to create payment link: ${errorPayload.slice(0, 250)}`,
      );
    }

    return (await response.json()) as RazorpayPaymentLinkResponse;
  }

  private toView(payment: PaymentTransactionDocument): PaymentStatusView {
    return {
      paymentId: String(payment._id),
      purpose: payment.purpose,
      status: payment.status,
      amountPaise: payment.amountPaise,
      currency: payment.currency,
      paymentUrl: payment.paymentLinkUrl,
      matchId: payment.matchId ? String(payment.matchId) : undefined,
      expiresAt: payment.expiresAt?.toISOString(),
      paidAt: payment.paidAt?.toISOString(),
    };
  }

  private extractString(value: unknown): string {
    return typeof value === 'string' ? value : '';
  }
}
