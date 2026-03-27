import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

import { SwipeAction } from '../dto/swipe.dto';

export type SwipeDocument = HydratedDocument<Swipe>;

@Schema({ timestamps: true })
export class Swipe {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  fromUserId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Profile', required: true })
  toProfileId!: Types.ObjectId;

  @Prop({ enum: SwipeAction, required: true })
  action!: SwipeAction;

  @Prop({ required: true })
  idempotencyKey!: string;

  @Prop({ default: false })
  hiddenAfterMatch!: boolean;

  @Prop()
  hiddenAfterMatchAt?: Date;
}

export const SwipeSchema = SchemaFactory.createForClass(Swipe);
SwipeSchema.index({ fromUserId: 1, idempotencyKey: 1 }, { unique: true });
SwipeSchema.index({ fromUserId: 1, toProfileId: 1, createdAt: -1 });
