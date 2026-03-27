import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type CreditWalletDocument = HydratedDocument<CreditWallet>;

@Schema({ timestamps: true })
export class CreditWallet {
  @Prop({ type: Types.ObjectId, ref: 'User', unique: true, required: true })
  userId!: Types.ObjectId;

  @Prop({ default: 0 })
  unlockCredits!: number;

  @Prop({ default: 0 })
  rewindCredits!: number;

  @Prop({ default: 0 })
  rolloverCredits!: number;

  @Prop({ type: Date })
  rolloverExpiresAt?: Date;
}

export const CreditWalletSchema = SchemaFactory.createForClass(CreditWallet);
