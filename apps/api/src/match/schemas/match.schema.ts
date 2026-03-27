import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type MatchDocument = HydratedDocument<Match>;

export enum MatchStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  EXPIRED = 'expired',
  UNMATCHED = 'unmatched',
}

@Schema({ timestamps: true })
export class Match {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userAId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  userBId!: Types.ObjectId;

  @Prop({ enum: MatchStatus, default: MatchStatus.PENDING })
  status!: MatchStatus;

  @Prop({ default: false })
  chatUnlocked!: boolean;

  @Prop({ type: Date, required: true })
  pendingExpiresAt!: Date;

  @Prop({ type: Date, required: true })
  freeWindowUntil!: Date;

  @Prop({ default: 0 })
  freeMessagesUsedA!: number;

  @Prop({ default: 0 })
  freeMessagesUsedB!: number;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  unlockedByUserId?: Types.ObjectId;

  @Prop({ type: Date })
  unlockedUntil?: Date;
}

export const MatchSchema = SchemaFactory.createForClass(Match);
MatchSchema.index({ userAId: 1, userBId: 1 }, { unique: true });
MatchSchema.index({ status: 1, pendingExpiresAt: 1 });
