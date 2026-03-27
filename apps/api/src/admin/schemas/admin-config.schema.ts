import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type AdminConfigDocument = HydratedDocument<AdminConfig>;

@Schema({ timestamps: true })
export class AdminConfig {
  @Prop({ required: true, unique: true })
  key!: string;

  @Prop({ required: true, type: Object })
  value!: Record<string, unknown>;
}

export const AdminConfigSchema = SchemaFactory.createForClass(AdminConfig);
