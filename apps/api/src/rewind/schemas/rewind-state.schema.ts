import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type RewindStateDocument = HydratedDocument<RewindState>;

@Schema({ timestamps: true })
export class RewindState {
  @Prop({ type: Types.ObjectId, ref: 'User', unique: true, required: true })
  userId!: Types.ObjectId;

  @Prop({ type: [Types.ObjectId], default: [] })
  rejectedProfileIds!: Types.ObjectId[];

  @Prop({ type: Types.ObjectId })
  lastRejectedProfileId?: Types.ObjectId;

  @Prop({ type: Date })
  lastRejectedAt?: Date;

  @Prop({ type: Date })
  freeDailyUsedAt?: Date;
}

export const RewindStateSchema = SchemaFactory.createForClass(RewindState);
