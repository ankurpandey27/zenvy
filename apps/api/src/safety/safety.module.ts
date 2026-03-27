import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { User, UserSchema } from '../auth/schemas/user.schema';
import {
  BlockRelation,
  BlockRelationSchema,
} from './schemas/block-relation.schema';
import { Report, ReportSchema } from './schemas/report.schema';
import { SafetyController } from './safety.controller';
import { SafetyService } from './safety.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: BlockRelation.name, schema: BlockRelationSchema },
      { name: Report.name, schema: ReportSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [SafetyController],
  providers: [SafetyService],
  exports: [SafetyService, MongooseModule],
})
export class SafetyModule {}
