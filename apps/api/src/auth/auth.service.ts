import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { hash, compare } from 'bcryptjs';

import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { User, UserDocument, UserRole } from './schemas/user.schema';

interface SessionUser {
  id: string;
  email: string;
  phone: string;
  role: UserRole;
  verified: boolean;
  active: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedAdminUser();
  }

  async register(
    dto: RegisterDto,
  ): Promise<{ accessToken: string; user: SessionUser }> {
    const [emailExists, phoneExists] = await Promise.all([
      this.userModel.findOne({ email: dto.email.toLowerCase() }),
      this.userModel.findOne({ phone: dto.phone }),
    ]);

    if (emailExists) throw new ConflictException('Email already registered');
    if (phoneExists) throw new ConflictException('Phone already registered');

    const created = await this.userModel.create({
      email: dto.email.toLowerCase(),
      phone: dto.phone,
      passwordHash: await hash(dto.password, 10),
      role: UserRole.USER,
      verified: false,
      active: true,
      lastActiveAt: new Date(),
    });

    return this.issueSession(created);
  }

  async login(
    dto: LoginDto,
  ): Promise<{ accessToken: string; user: SessionUser }> {
    const existing = await this.userModel.findOne({
      email: dto.email.toLowerCase(),
    });
    if (!existing) throw new UnauthorizedException('Invalid credentials');

    const valid = await compare(dto.password, existing.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    if (!existing.active)
      throw new UnauthorizedException('Account is disabled');

    const user = await this.userModel.findByIdAndUpdate(
      existing._id,
      { lastActiveAt: new Date() },
      { returnDocument: 'after' },
    );
    if (!user) throw new UnauthorizedException('Invalid credentials');
    return this.issueSession(user);
  }

  async findUserById(userId: string): Promise<UserDocument> {
    const user = await this.userModel
      .findById(userId)
      .select({ passwordHash: 0 });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private async issueSession(
    user: UserDocument,
  ): Promise<{ accessToken: string; user: SessionUser }> {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        role: user.role,
        verified: user.verified,
        active: user.active,
      },
    };
  }

  private async seedAdminUser(): Promise<void> {
    const adminEmail = this.configService
      .get<string>('ADMIN_EMAIL', 'admin@zenvy.app')
      .toLowerCase();
    const adminPassword = this.configService.get<string>(
      'ADMIN_PASSWORD',
      'ChangeMe@123',
    );
    const adminPhone = '+910000000001';

    const existing = await this.userModel.findOne({ email: adminEmail });
    if (existing) return;

    await this.userModel.create({
      email: adminEmail,
      phone: adminPhone,
      passwordHash: await hash(adminPassword, 10),
      role: UserRole.SUPER_ADMIN,
      verified: true,
      active: true,
      lastActiveAt: new Date(),
    });
  }
}
