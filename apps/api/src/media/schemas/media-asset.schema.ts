import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MediaAssetDocument = HydratedDocument<MediaAsset>;

export enum MediaKind {
  PROFILE_PHOTO = 'profile_photo',
  CHAT_IMAGE = 'chat_image',
  CHAT_VIDEO = 'chat_video',
  CHAT_AUDIO = 'chat_audio',
}

export enum MediaStorage {
  S3 = 's3',
  LOCAL = 'local',
}

export enum MediaSyncStatus {
  UPLOADED = 'uploaded',
  PENDING_SYNC = 'pending_sync',
  FAILED = 'failed',
}

@Schema({ timestamps: true })
export class MediaAsset {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userId!: Types.ObjectId;

  @Prop({ enum: MediaKind, required: true })
  kind!: MediaKind;

  @Prop({ required: true })
  mimeType!: string;

  @Prop({ required: true })
  originalName!: string;

  @Prop({ required: true })
  sizeBytes!: number;

  @Prop({ enum: MediaStorage, required: true })
  storage!: MediaStorage;

  @Prop({ enum: MediaSyncStatus, required: true })
  syncStatus!: MediaSyncStatus;

  @Prop()
  s3Bucket?: string;

  @Prop()
  s3Key?: string;

  @Prop()
  localPath?: string;

  @Prop({ required: true, unique: true })
  accessToken!: string;

  @Prop({ required: true })
  publicUrl!: string;

  @Prop({ type: Object, default: {} })
  metadata!: Record<string, unknown>;

  @Prop({ default: 0 })
  syncAttempts!: number;

  @Prop()
  lastSyncError?: string;

  @Prop()
  createdAt?: Date;

  @Prop()
  updatedAt?: Date;
}

export const MediaAssetSchema = SchemaFactory.createForClass(MediaAsset);
MediaAssetSchema.index({ userId: 1, kind: 1, createdAt: -1 });
MediaAssetSchema.index({ syncStatus: 1, updatedAt: 1 });
