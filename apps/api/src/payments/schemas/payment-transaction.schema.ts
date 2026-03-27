import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type PaymentTransactionDocument = HydratedDocument<PaymentTransaction>;

export enum PaymentPurpose {
  MATCH_UNLOCK = 'match_unlock',
  CREDIT_PURCHASE = 'credit_purchase',
}

export enum PaymentProvider {
  RAZORPAY = 'razorpay',
}

export enum PaymentStatus {
  CREATED = 'created',
  PAID = 'paid',
  FAILED = 'failed',
  EXPIRED = 'expired',
}

@Schema({ timestamps: true })
export class PaymentTransaction {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Match' })
  matchId?: Types.ObjectId;

  @Prop({ enum: PaymentPurpose, required: true })
  purpose!: PaymentPurpose;

  @Prop({ enum: PaymentProvider, default: PaymentProvider.RAZORPAY })
  provider!: PaymentProvider;

  @Prop({ required: true })
  amountPaise!: number;

  @Prop({ default: 'INR' })
  currency!: string;

  @Prop({ required: true, unique: true })
  idempotencyKey!: string;

  @Prop({ required: true, unique: true })
  receiptId!: string;

  @Prop()
  providerLinkId?: string;

  @Prop()
  paymentLinkUrl?: string;

  @Prop()
  providerPaymentId?: string;

  @Prop({ enum: PaymentStatus, default: PaymentStatus.CREATED })
  status!: PaymentStatus;

  @Prop({ default: false })
  webhookVerified!: boolean;

  @Prop({ default: false })
  applied!: boolean;

  @Prop({ type: [String], default: [] })
  webhookEventIds!: string[];

  @Prop({ type: Object, default: {} })
  metadata!: Record<string, unknown>;

  @Prop({ type: Date })
  expiresAt?: Date;

  @Prop({ type: Date })
  paidAt?: Date;

  @Prop()
  createdAt?: Date;

  @Prop()
  updatedAt?: Date;
}

export const PaymentTransactionSchema =
  SchemaFactory.createForClass(PaymentTransaction);
PaymentTransactionSchema.index({ userId: 1, purpose: 1, createdAt: -1 });
PaymentTransactionSchema.index({ providerLinkId: 1 }, { sparse: true });
