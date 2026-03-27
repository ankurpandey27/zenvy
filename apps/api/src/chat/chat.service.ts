import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import {
  MediaAsset,
  MediaAssetDocument,
  MediaKind,
} from '../media/schemas/media-asset.schema';
import { SafetyService } from '../safety/safety.service';
import { SendMessageDto } from './dto/send-message.dto';
import {
  ChatMessageType,
  Message,
  MessageRetentionMode,
  MessageDocument,
} from './schemas/message.schema';
import {
  Match,
  MatchDocument,
  MatchStatus,
} from '../match/schemas/match.schema';

const ABUSIVE_TERMS = [
  'fuck',
  'fucking',
  'shit',
  'bitch',
  'bastard',
  'asshole',
  'slut',
  'whore',
  'idiot',
  'moron',
  'chutiya',
  'madarchod',
  'bhenchod',
];

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(Message.name)
    private readonly messageModel: Model<MessageDocument>,
    @InjectModel(Match.name) private readonly matchModel: Model<MatchDocument>,
    @InjectModel(MediaAsset.name)
    private readonly mediaAssetModel: Model<MediaAssetDocument>,
    private readonly safetyService: SafetyService,
  ) {}

  async listMessages(
    userId: string,
    matchId: string,
  ): Promise<MessageDocument[]> {
    const match = await this.matchModel.findById(matchId);
    if (!match) throw new NotFoundException('Match not found');
    const counterpartyUserId = this.assertParticipant(match, userId);
    await this.ensureNotBlocked(userId, counterpartyUserId);

    const now = new Date();
    const messages = await this.messageModel
      .find({
        matchId: new Types.ObjectId(matchId),
      })
      .sort({ createdAt: 1 });

    const markDeleted: Types.ObjectId[] = [];
    const markReadAndDelete: Types.ObjectId[] = [];
    const visible: MessageDocument[] = [];

    for (const message of messages) {
      if (message.deletedAt && message.deletedAt.getTime() <= now.getTime()) {
        continue;
      }
      if (message.expiresAt && message.expiresAt.getTime() <= now.getTime()) {
        markDeleted.push(message._id);
        continue;
      }

      const incoming = String(message.senderUserId) !== userId;
      if (
        incoming &&
        message.retentionMode === MessageRetentionMode.AFTER_READ
      ) {
        if (message.readByRecipientAt) {
          markDeleted.push(message._id);
          continue;
        }
        markReadAndDelete.push(message._id);
      }

      visible.push(message);
    }

    if (markDeleted.length > 0) {
      await this.messageModel.updateMany(
        { _id: { $in: markDeleted } },
        { $set: { deletedAt: now } },
      );
    }
    if (markReadAndDelete.length > 0) {
      await this.messageModel.updateMany(
        { _id: { $in: markReadAndDelete } },
        { $set: { readByRecipientAt: now, deletedAt: now } },
      );
    }

    return visible;
  }

  async sendMessage(
    userId: string,
    dto: SendMessageDto,
  ): Promise<MessageDocument> {
    const trimmedText = dto.text?.trim() || '';
    const gifUrl = dto.gifUrl?.trim();
    if (!trimmedText && !dto.attachmentAssetId && !gifUrl) {
      throw new BadRequestException('Message text or attachment is required.');
    }
    this.assertNoAbusiveLanguage(trimmedText);

    const match = await this.matchModel.findById(dto.matchId);
    if (!match) throw new NotFoundException('Match not found');
    const counterpartyUserId = this.assertParticipant(match, userId);
    await this.ensureNotBlocked(userId, counterpartyUserId);

    if (
      match.status === MatchStatus.EXPIRED ||
      match.status === MatchStatus.UNMATCHED
    ) {
      throw new BadRequestException('Match is closed');
    }

    if (!match.chatUnlocked) {
      const inFreeWindow = match.freeWindowUntil.getTime() > Date.now();
      if (!inFreeWindow)
        throw new BadRequestException('Chat locked. Unlock required.');

      if (String(match.userAId) === userId) {
        if (match.freeMessagesUsedA >= 3)
          throw new BadRequestException(
            'Free starter quota exhausted. Unlock required.',
          );
        match.freeMessagesUsedA += 1;
      } else {
        if (match.freeMessagesUsedB >= 3)
          throw new BadRequestException(
            'Free starter quota exhausted. Unlock required.',
          );
        match.freeMessagesUsedB += 1;
      }

      await match.save();
    }

    let attachment:
      | {
          assetId?: Types.ObjectId;
          kind: string;
          url: string;
          mimeType: string;
          fileName: string;
          sizeBytes: number;
        }
      | undefined;

    let messageType = ChatMessageType.TEXT;
    if (dto.attachmentAssetId) {
      const asset = await this.mediaAssetModel.findOne({
        _id: new Types.ObjectId(dto.attachmentAssetId),
        userId: new Types.ObjectId(userId),
      });
      if (!asset) throw new NotFoundException('Attachment asset not found');
      if (
        asset.kind !== MediaKind.CHAT_IMAGE &&
        asset.kind !== MediaKind.CHAT_VIDEO &&
        asset.kind !== MediaKind.CHAT_AUDIO
      ) {
        throw new BadRequestException(
          'Invalid media kind for chat attachment.',
        );
      }
      const rawMatchId = asset.metadata?.matchId;
      const assetMatchId = typeof rawMatchId === 'string' ? rawMatchId : '';
      if (assetMatchId && assetMatchId !== dto.matchId) {
        throw new BadRequestException(
          'Attachment was uploaded for a different match.',
        );
      }

      messageType =
        asset.kind === MediaKind.CHAT_IMAGE
          ? ChatMessageType.IMAGE
          : asset.kind === MediaKind.CHAT_VIDEO
            ? ChatMessageType.VIDEO
            : ChatMessageType.AUDIO;
      attachment = {
        assetId: asset._id,
        kind: asset.kind,
        url: asset.publicUrl,
        mimeType: asset.mimeType,
        fileName: asset.originalName,
        sizeBytes: asset.sizeBytes,
      };
    } else if (gifUrl) {
      messageType = ChatMessageType.IMAGE;
      attachment = {
        kind: MediaKind.CHAT_IMAGE,
        url: gifUrl,
        mimeType: 'image/gif',
        fileName: 'gif.gif',
        sizeBytes: 0,
      };
    }

    const retentionMode = dto.retentionMode || MessageRetentionMode.NEVER;
    const expiresAt = this.resolveRetentionExpiry(retentionMode);

    return this.messageModel.create({
      matchId: new Types.ObjectId(dto.matchId),
      senderUserId: new Types.ObjectId(userId),
      messageType,
      text: trimmedText,
      attachment,
      retentionMode,
      expiresAt,
    });
  }

  private assertParticipant(match: MatchDocument, userId: string): string {
    const allowed =
      String(match.userAId) === userId || String(match.userBId) === userId;
    if (!allowed) throw new ForbiddenException('Chat access denied');
    return String(match.userAId) === userId
      ? String(match.userBId)
      : String(match.userAId);
  }

  private resolveRetentionExpiry(mode: MessageRetentionMode): Date | undefined {
    if (mode === MessageRetentionMode.DAY_1) {
      return new Date(Date.now() + 24 * 60 * 60 * 1000);
    }
    if (mode === MessageRetentionMode.DAY_7) {
      return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }
    return undefined;
  }

  private assertNoAbusiveLanguage(text: string): void {
    if (!text) return;
    const normalized = text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
    const hasAbusiveWord = ABUSIVE_TERMS.some((term) =>
      new RegExp(`\\b${term}\\b`, 'i').test(normalized),
    );
    if (hasAbusiveWord) {
      throw new BadRequestException(
        'Message blocked: abusive language is not allowed.',
      );
    }
  }

  private async ensureNotBlocked(userAId: string, userBId: string) {
    const blocked = await this.safetyService.isEitherBlocked(userAId, userBId);
    if (blocked) {
      throw new ForbiddenException(
        'Chat unavailable because one user has blocked the other.',
      );
    }
  }
}
