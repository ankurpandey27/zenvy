import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Request, Response } from 'express';
import * as fs from 'fs';
import { promises as fsPromises } from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import { Readable } from 'stream';

import { Profile, ProfileDocument } from '../profile/schemas/profile.schema';
import { UploadMediaDto } from './dto/upload-media.dto';
import {
  MediaAsset,
  MediaAssetDocument,
  MediaKind,
  MediaStorage,
  MediaSyncStatus,
} from './schemas/media-asset.schema';

interface UploadedMediaView {
  assetId: string;
  kind: MediaKind;
  mimeType: string;
  sizeBytes: number;
  syncStatus: MediaSyncStatus;
  publicUrl: string;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly s3Client?: S3Client;
  private readonly s3Bucket?: string;
  private readonly tempRoot: string;

  constructor(
    private readonly configService: ConfigService,
    @InjectModel(MediaAsset.name)
    private readonly mediaAssetModel: Model<MediaAssetDocument>,
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
  ) {
    this.tempRoot = path.resolve(
      process.cwd(),
      this.configService.get<string>('MEDIA_TEMP_DIR', './tmp/media'),
    );

    const region = this.configService.get<string>('AWS_S3_REGION');
    const bucket = this.configService.get<string>('AWS_S3_BUCKET');
    if (region && bucket) {
      const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
      const secretAccessKey = this.configService.get<string>(
        'AWS_SECRET_ACCESS_KEY',
      );

      this.s3Client = new S3Client({
        region,
        ...(accessKeyId && secretAccessKey
          ? {
              credentials: { accessKeyId, secretAccessKey },
            }
          : {}),
      });
      this.s3Bucket = bucket;
    }
  }

  async uploadUserMedia(
    userId: string,
    file: Express.Multer.File | undefined,
    dto: UploadMediaDto,
    req?: Request,
  ): Promise<UploadedMediaView> {
    if (!file) throw new BadRequestException('No file uploaded');
    this.validateKindRequirements(dto);
    this.validateFile(file, dto.kind);

    const token = randomUUID();
    const publicUrl = this.buildPublicUrl(token, req);
    const metadata: Record<string, unknown> = dto.matchId
      ? { matchId: dto.matchId }
      : {};
    const normalizedUserId = new Types.ObjectId(userId);

    if (this.s3Client && this.s3Bucket) {
      try {
        const key = this.buildS3Key(userId, dto.kind, file.originalname);
        await this.s3Client.send(
          new PutObjectCommand({
            Bucket: this.s3Bucket,
            Key: key,
            Body: file.buffer,
            ContentType: file.mimetype,
          }),
        );

        const saved = await this.mediaAssetModel.create({
          userId: normalizedUserId,
          kind: dto.kind,
          mimeType: file.mimetype,
          originalName: file.originalname,
          sizeBytes: file.size,
          storage: MediaStorage.S3,
          syncStatus: MediaSyncStatus.UPLOADED,
          s3Bucket: this.s3Bucket,
          s3Key: key,
          accessToken: token,
          publicUrl,
          metadata,
        });

        await this.applySideEffects(normalizedUserId, dto.kind, publicUrl);
        return this.toView(saved);
      } catch (error) {
        this.logger.warn(
          `S3 upload failed for user ${userId}. Falling back to local temp: ${
            error instanceof Error ? error.message : 'unknown error'
          }`,
        );
      }
    }

    const localPath = await this.writeLocalFile(userId, dto.kind, file);
    const saved = await this.mediaAssetModel.create({
      userId: normalizedUserId,
      kind: dto.kind,
      mimeType: file.mimetype,
      originalName: file.originalname,
      sizeBytes: file.size,
      storage: MediaStorage.LOCAL,
      syncStatus: MediaSyncStatus.PENDING_SYNC,
      localPath,
      accessToken: token,
      publicUrl,
      metadata,
      lastSyncError: 'Stored locally. Awaiting cron sync to S3.',
    });

    await this.applySideEffects(normalizedUserId, dto.kind, publicUrl);
    return this.toView(saved);
  }

  async streamPublicByToken(token: string, res: Response): Promise<void> {
    const asset = await this.mediaAssetModel.findOne({ accessToken: token });
    if (!asset) throw new NotFoundException('Media not found');

    if (asset.storage === MediaStorage.LOCAL && asset.localPath) {
      if (!fs.existsSync(asset.localPath))
        throw new NotFoundException('Local media file not found');

      const stat = await fsPromises.stat(asset.localPath);
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('Content-Length', stat.size);
      fs.createReadStream(asset.localPath).pipe(res);
      return;
    }

    if (asset.storage === MediaStorage.S3 && asset.s3Key && asset.s3Bucket) {
      if (!this.s3Client)
        throw new NotFoundException('Media storage client not available');

      const object = await this.s3Client.send(
        new GetObjectCommand({
          Bucket: asset.s3Bucket,
          Key: asset.s3Key,
        }),
      );

      res.setHeader('Content-Type', object.ContentType || asset.mimeType);
      if (object.ContentLength)
        res.setHeader('Content-Length', object.ContentLength);
      const body = object.Body as Readable | undefined;
      if (!body) throw new NotFoundException('Media stream not available');
      body.pipe(res);
      return;
    }

    throw new NotFoundException('Media asset is unavailable');
  }

  async getAssetForOwner(
    userId: string,
    assetId: string,
  ): Promise<MediaAssetDocument> {
    const asset = await this.mediaAssetModel.findOne({
      _id: new Types.ObjectId(assetId),
      userId: new Types.ObjectId(userId),
    });
    if (!asset) throw new NotFoundException('Media asset not found');
    return asset;
  }

  @Cron('*/5 * * * *')
  async syncPendingLocalMedia(): Promise<void> {
    if (!this.s3Client || !this.s3Bucket) return;

    const pending = await this.mediaAssetModel
      .find({
        storage: MediaStorage.LOCAL,
        syncStatus: MediaSyncStatus.PENDING_SYNC,
        localPath: { $exists: true, $ne: null },
      })
      .sort({ updatedAt: 1 })
      .limit(25);

    for (const asset of pending) {
      if (!asset.localPath) continue;
      try {
        if (!fs.existsSync(asset.localPath)) {
          asset.syncStatus = MediaSyncStatus.FAILED;
          asset.lastSyncError = 'Local file missing before sync.';
          await asset.save();
          continue;
        }

        const buffer = await fsPromises.readFile(asset.localPath);
        const key = this.buildS3Key(
          String(asset.userId),
          asset.kind,
          asset.originalName,
        );

        await this.s3Client.send(
          new PutObjectCommand({
            Bucket: this.s3Bucket,
            Key: key,
            Body: buffer,
            ContentType: asset.mimeType,
          }),
        );

        await fsPromises.unlink(asset.localPath);

        asset.storage = MediaStorage.S3;
        asset.syncStatus = MediaSyncStatus.UPLOADED;
        asset.s3Bucket = this.s3Bucket;
        asset.s3Key = key;
        asset.localPath = undefined;
        asset.lastSyncError = undefined;
        await asset.save();
      } catch (error) {
        asset.syncAttempts += 1;
        asset.lastSyncError =
          error instanceof Error ? error.message.slice(0, 300) : 'sync failed';
        await asset.save();
      }
    }
  }

  private async applySideEffects(
    userId: Types.ObjectId,
    kind: MediaKind,
    publicUrl: string,
  ): Promise<void> {
    if (kind !== MediaKind.PROFILE_PHOTO) return;
    const profile = await this.profileModel.findOne({ userId });
    if (!profile) return;
    const existing = profile.photos || [];
    const deduped = [
      publicUrl,
      ...existing.filter((item) => item !== publicUrl),
    ];
    profile.photos = deduped.slice(0, 6);
    await profile.save();
  }

  private buildPublicUrl(accessToken: string, req?: Request): string {
    const requestHost = req?.headers.host;
    const forwardedProto = req?.headers['x-forwarded-proto'];
    const protoHeader = Array.isArray(forwardedProto)
      ? forwardedProto[0]
      : forwardedProto;
    const proto = (protoHeader || req?.protocol || 'http').split(',')[0].trim();
    const requestBase = requestHost ? `${proto}://${requestHost}` : '';

    const configuredBase = this.configService.get<string>(
      'API_PUBLIC_BASE_URL',
    );
    const port = this.configService.get<number>('PORT', 4100);
    const base =
      configuredBase && configuredBase.trim().length > 0
        ? configuredBase
        : requestBase || `http://127.0.0.1:${port}`;
    return `${base.replace(/\/+$/, '')}/api/v1/media/public/${accessToken}`;
  }

  private validateKindRequirements(dto: UploadMediaDto): void {
    const isChatKind =
      dto.kind === MediaKind.CHAT_IMAGE ||
      dto.kind === MediaKind.CHAT_VIDEO ||
      dto.kind === MediaKind.CHAT_AUDIO;

    if (isChatKind && !dto.matchId) {
      throw new BadRequestException('matchId is required for chat attachments');
    }
  }

  private async writeLocalFile(
    userId: string,
    kind: MediaKind,
    file: Express.Multer.File,
  ): Promise<string> {
    const userDir = path.join(this.tempRoot, userId, kind);
    await fsPromises.mkdir(userDir, { recursive: true });
    const ext =
      path.extname(file.originalname) || this.defaultExt(file.mimetype);
    const filename = `${Date.now()}-${randomUUID()}${ext}`;
    const fullPath = path.join(userDir, filename);
    await fsPromises.writeFile(fullPath, file.buffer);
    return fullPath;
  }

  private buildS3Key(
    userId: string,
    kind: MediaKind,
    originalName: string,
  ): string {
    const now = new Date();
    const ext = path.extname(originalName) || '.bin';
    const sanitized = originalName
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '-')
      .slice(-60);
    return [
      'users',
      userId,
      kind,
      String(now.getUTCFullYear()),
      String(now.getUTCMonth() + 1).padStart(2, '0'),
      `${Date.now()}-${randomUUID()}-${sanitized || `file${ext}`}`,
    ].join('/');
  }

  private defaultExt(mimeType: string): string {
    if (mimeType.startsWith('image/')) return '.jpg';
    if (mimeType.startsWith('video/')) return '.mp4';
    if (mimeType.startsWith('audio/')) return '.m4a';
    return '.bin';
  }

  private validateFile(file: Express.Multer.File, kind: MediaKind): void {
    const isImage = file.mimetype.startsWith('image/');
    const isVideo = file.mimetype.startsWith('video/');
    const isAudio = file.mimetype.startsWith('audio/');

    const maxImageBytes = 10 * 1024 * 1024;
    const maxVideoBytes = 60 * 1024 * 1024;
    const maxAudioBytes = 20 * 1024 * 1024;

    if (kind === MediaKind.PROFILE_PHOTO || kind === MediaKind.CHAT_IMAGE) {
      if (!isImage)
        throw new BadRequestException('Only image files are allowed');
      if (file.size > maxImageBytes)
        throw new BadRequestException('Image file size must be <= 10MB');
      return;
    }

    if (kind === MediaKind.CHAT_VIDEO) {
      if (!isVideo)
        throw new BadRequestException('Only video files are allowed');
      if (file.size > maxVideoBytes)
        throw new BadRequestException('Video file size must be <= 60MB');
      return;
    }

    if (kind === MediaKind.CHAT_AUDIO) {
      if (!isAudio)
        throw new BadRequestException('Only audio files are allowed');
      if (file.size > maxAudioBytes)
        throw new BadRequestException('Audio file size must be <= 20MB');
      return;
    }

    throw new BadRequestException('Unsupported media kind');
  }

  private toView(asset: MediaAssetDocument): UploadedMediaView {
    return {
      assetId: String(asset._id),
      kind: asset.kind,
      mimeType: asset.mimeType,
      sizeBytes: asset.sizeBytes,
      syncStatus: asset.syncStatus,
      publicUrl: asset.publicUrl,
    };
  }
}
