import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type BlockRelationDocument = HydratedDocument<BlockRelation>;

@Schema({ timestamps: true })
export class BlockRelation {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  blockerUserId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  blockedUserId!: Types.ObjectId;

  @Prop({ default: 'manual' })
  source!: string;

  @Prop()
  reason?: string;

  @Prop()
  createdAt?: Date;

  @Prop()
  updatedAt?: Date;
}

export const BlockRelationSchema = SchemaFactory.createForClass(BlockRelation);
BlockRelationSchema.index(
  { blockerUserId: 1, blockedUserId: 1 },
  { unique: true },
);
BlockRelationSchema.index({ blockerUserId: 1, createdAt: -1 });
