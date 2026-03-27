import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MessageDocument = HydratedDocument<Message>;

export enum ChatMessageType {
  TEXT = 'text',
  IMAGE = 'image',
  VIDEO = 'video',
  AUDIO = 'audio',
}

export enum MessageRetentionMode {
  NEVER = 'never',
  AFTER_READ = 'after_read',
  DAY_1 = '1d',
  DAY_7 = '7d',
}

@Schema({ _id: false })
export class MessageAttachment {
  @Prop({ type: Types.ObjectId, ref: 'MediaAsset' })
  assetId?: Types.ObjectId;

  @Prop({ required: true })
  kind!: string;

  @Prop({ required: true })
  url!: string;

  @Prop({ required: true })
  mimeType!: string;

  @Prop({ required: true })
  fileName!: string;

  @Prop({ required: true })
  sizeBytes!: number;
}

@Schema({ timestamps: true })
export class Message {
  @Prop({ type: Types.ObjectId, ref: 'Match', required: true })
  matchId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  senderUserId!: Types.ObjectId;

  @Prop({ enum: ChatMessageType, default: ChatMessageType.TEXT })
  messageType!: ChatMessageType;

  @Prop({ default: '', trim: true })
  text!: string;

  @Prop({ type: MessageAttachment })
  attachment?: MessageAttachment;

  @Prop({
    enum: MessageRetentionMode,
    default: MessageRetentionMode.NEVER,
  })
  retentionMode!: MessageRetentionMode;

  @Prop()
  expiresAt?: Date;

  @Prop()
  readByRecipientAt?: Date;

  @Prop()
  deletedAt?: Date;
}

export const MessageSchema = SchemaFactory.createForClass(Message);
MessageSchema.index({ matchId: 1, createdAt: 1 });
MessageSchema.index({ deletedAt: 1, expiresAt: 1 });
