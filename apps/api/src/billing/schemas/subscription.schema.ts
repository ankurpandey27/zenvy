import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SubscriptionDocument = HydratedDocument<Subscription>;

export enum SubscriptionStatus {
  ACTIVE = 'active',
  CANCELED = 'canceled',
  EXPIRED = 'expired',
}

export enum SubscriptionPlanId {
  MATCH_PACK_149 = 'match-pack-149',
  MATCH_PLUS_299 = 'match-plus-299',
}

@Schema({ timestamps: true })
export class Subscription {
  @Prop({ type: Types.ObjectId, ref: 'User', unique: true, required: true })
  userId!: Types.ObjectId;

  @Prop({
    enum: SubscriptionPlanId,
    default: SubscriptionPlanId.MATCH_PACK_149,
  })
  planId!: SubscriptionPlanId;

  @Prop({ enum: SubscriptionStatus, default: SubscriptionStatus.ACTIVE })
  status!: SubscriptionStatus;

  @Prop({ default: 149 })
  priceInr!: number;

  @Prop({ default: 8 })
  includedUnlockCredits!: number;

  @Prop({ default: 2 })
  includedRewindCredits!: number;

  @Prop({ default: true })
  aiPromptAssistEnabled!: boolean;

  @Prop({ type: Date, required: true })
  startedAt!: Date;

  @Prop({ type: Date, required: true })
  renewsAt!: Date;

  @Prop({ default: true })
  autoRenew!: boolean;
}

export const SubscriptionSchema = SchemaFactory.createForClass(Subscription);
SubscriptionSchema.index({ status: 1, renewsAt: 1 });
