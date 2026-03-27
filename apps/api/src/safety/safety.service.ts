import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { User, UserDocument } from '../auth/schemas/user.schema';
import {
  BlockRelation,
  BlockRelationDocument,
} from './schemas/block-relation.schema';
import { Report, ReportDocument, ReportStatus } from './schemas/report.schema';

@Injectable()
export class SafetyService {
  constructor(
    @InjectModel(BlockRelation.name)
    private readonly blockModel: Model<BlockRelationDocument>,
    @InjectModel(Report.name)
    private readonly reportModel: Model<ReportDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async blockUser(
    blockerUserId: string,
    blockedUserId: string,
    reason?: string,
    source = 'manual',
  ): Promise<BlockRelationDocument> {
    if (blockerUserId === blockedUserId) {
      throw new BadRequestException('You cannot block your own account.');
    }
    const blockedExists = await this.userModel.exists({
      _id: new Types.ObjectId(blockedUserId),
    });
    if (!blockedExists) throw new BadRequestException('User not found.');

    return this.blockModel.findOneAndUpdate(
      {
        blockerUserId: new Types.ObjectId(blockerUserId),
        blockedUserId: new Types.ObjectId(blockedUserId),
      },
      {
        blockerUserId: new Types.ObjectId(blockerUserId),
        blockedUserId: new Types.ObjectId(blockedUserId),
        source,
        reason,
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }

  async unblockUser(
    blockerUserId: string,
    blockedUserId: string,
  ): Promise<void> {
    await this.blockModel.deleteOne({
      blockerUserId: new Types.ObjectId(blockerUserId),
      blockedUserId: new Types.ObjectId(blockedUserId),
    });
  }

  async listBlockedUsers(blockerUserId: string) {
    const records = await this.blockModel
      .find({
        blockerUserId: new Types.ObjectId(blockerUserId),
      })
      .sort({ createdAt: -1 })
      .limit(300)
      .lean();

    const blockedIds = records.map((record) => record.blockedUserId);
    const users = await this.userModel
      .find({ _id: { $in: blockedIds } })
      .select({ email: 1, phone: 1, verified: 1, active: 1 })
      .lean();
    const userMap = new Map(users.map((user) => [String(user._id), user]));

    return records.map((record) => ({
      blockedUserId: String(record.blockedUserId),
      source: record.source,
      reason: record.reason,
      createdAt: record.createdAt,
      user: userMap.get(String(record.blockedUserId)) || null,
    }));
  }

  async createReport(input: {
    reporterUserId: string;
    targetUserId: string;
    matchId?: string;
    source: string;
    reasonCategory: string;
    detail?: string;
  }): Promise<ReportDocument> {
    if (input.reporterUserId === input.targetUserId) {
      throw new BadRequestException('You cannot report your own account.');
    }

    const targetExists = await this.userModel.exists({
      _id: new Types.ObjectId(input.targetUserId),
    });
    if (!targetExists) {
      throw new BadRequestException('User not found.');
    }

    const openExisting = await this.reportModel.findOne({
      reporterUserId: new Types.ObjectId(input.reporterUserId),
      targetUserId: new Types.ObjectId(input.targetUserId),
      source: input.source,
      reasonCategory: input.reasonCategory,
      status: { $in: [ReportStatus.OPEN, ReportStatus.REVIEWING] },
    });
    if (openExisting) {
      return openExisting;
    }

    return this.reportModel.create({
      reporterUserId: new Types.ObjectId(input.reporterUserId),
      targetUserId: new Types.ObjectId(input.targetUserId),
      matchId: input.matchId ? new Types.ObjectId(input.matchId) : undefined,
      source: input.source,
      reasonCategory: input.reasonCategory,
      detail: input.detail?.trim() || '',
      status: ReportStatus.OPEN,
    });
  }

  async listMyReports(reporterUserId: string) {
    const reports = await this.reportModel
      .find({ reporterUserId: new Types.ObjectId(reporterUserId) })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean<Array<Report & { _id: Types.ObjectId }>>();

    const targetIds = reports.map((report) => report.targetUserId);
    const targets = await this.userModel
      .find({ _id: { $in: targetIds } })
      .select({ email: 1, phone: 1, verified: 1, active: 1 })
      .lean<
        Array<{
          _id: Types.ObjectId;
          email?: string;
          phone?: string;
          verified?: boolean;
          active?: boolean;
        }>
      >();
    const targetMap = new Map(targets.map((user) => [String(user._id), user]));

    return reports.map((report) => {
      const target = targetMap.get(String(report.targetUserId));
      return {
        _id: String(report._id),
        targetUserId: String(report.targetUserId),
        matchId: report.matchId ? String(report.matchId) : undefined,
        source: report.source,
        reasonCategory: report.reasonCategory,
        detail: report.detail,
        status: report.status,
        adminNote: report.adminNote,
        resolutionAction: report.resolutionAction,
        createdAt: report.createdAt,
        reviewedAt: report.reviewedAt,
        targetUser: target
          ? {
              _id: String(target._id),
              email: target.email,
              phone: target.phone,
              verified: target.verified,
              active: target.active,
            }
          : null,
      };
    });
  }

  async isEitherBlocked(userAId: string, userBId: string): Promise<boolean> {
    const record = await this.blockModel.findOne({
      $or: [
        {
          blockerUserId: new Types.ObjectId(userAId),
          blockedUserId: new Types.ObjectId(userBId),
        },
        {
          blockerUserId: new Types.ObjectId(userBId),
          blockedUserId: new Types.ObjectId(userAId),
        },
      ],
    });
    return Boolean(record);
  }

  async getBlockedUserIdsForUser(userId: string): Promise<Types.ObjectId[]> {
    const relations = await this.blockModel
      .find({
        $or: [
          { blockerUserId: new Types.ObjectId(userId) },
          { blockedUserId: new Types.ObjectId(userId) },
        ],
      })
      .select({ blockerUserId: 1, blockedUserId: 1 })
      .lean();

    const ids = new Set<string>();
    relations.forEach((relation) => {
      const blocker = String(relation.blockerUserId);
      const blocked = String(relation.blockedUserId);
      if (blocker === userId) ids.add(blocked);
      if (blocked === userId) ids.add(blocker);
    });

    return Array.from(ids).map((id) => new Types.ObjectId(id));
  }
}
