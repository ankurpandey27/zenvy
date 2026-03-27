import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ReportDocument = HydratedDocument<Report>;

export enum ReportSource {
  DISCOVER = 'discover',
  MATCH = 'match',
  CHAT = 'chat',
  PROFILE = 'profile',
}

export enum ReportReasonCategory {
  FAKE_PROFILE = 'fake_profile',
  HARASSMENT = 'harassment',
  ABUSIVE_LANGUAGE = 'abusive_language',
  INAPPROPRIATE_CONTENT = 'inappropriate_content',
  OFFLINE_SAFETY = 'offline_safety',
  OTHER = 'other',
}

export enum ReportStatus {
  OPEN = 'open',
  REVIEWING = 'reviewing',
  RESOLVED = 'resolved',
  DISMISSED = 'dismissed',
}

@Schema({ timestamps: true })
export class Report {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  reporterUserId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  targetUserId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Match' })
  matchId?: Types.ObjectId;

  @Prop({ enum: ReportSource, required: true })
  source!: ReportSource;

  @Prop({ enum: ReportReasonCategory, required: true })
  reasonCategory!: ReportReasonCategory;

  @Prop({ default: '', trim: true })
  detail!: string;

  @Prop({ enum: ReportStatus, default: ReportStatus.OPEN })
  status!: ReportStatus;

  @Prop({ default: '', trim: true })
  adminNote!: string;

  @Prop({ default: '', trim: true })
  resolutionAction!: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  reviewedByUserId?: Types.ObjectId;

  @Prop()
  reviewedAt?: Date;

  @Prop()
  createdAt?: Date;

  @Prop()
  updatedAt?: Date;
}

export const ReportSchema = SchemaFactory.createForClass(Report);
ReportSchema.index({ reporterUserId: 1, createdAt: -1 });
ReportSchema.index({ targetUserId: 1, status: 1, createdAt: -1 });
