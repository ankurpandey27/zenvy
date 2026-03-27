import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

export enum UserRole {
  USER = 'user',
  SUPER_ADMIN = 'super_admin',
  MODERATOR = 'moderator',
  OPS_ANALYST = 'ops_analyst',
}

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true, unique: true, trim: true })
  phone!: string;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({ enum: UserRole, default: UserRole.USER })
  role!: UserRole;

  @Prop({ default: false })
  verified!: boolean;

  @Prop({ default: true })
  active!: boolean;

  @Prop({ type: Date, default: Date.now })
  lastActiveAt!: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
