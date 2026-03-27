import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import {
  CurrentUser,
  JwtUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminUserFiltersDto } from './dto/admin-user-filters.dto';
import { ReviewReportDto } from './dto/review-report.dto';
import { SeedBulkDto } from './dto/seed-bulk.dto';
import { AdminGuard } from './guards/admin.guard';
import { AdminService } from './admin.service';
import { UpdateConfigDto } from './dto/update-config.dto';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  dashboard(@Query() query: AdminUserFiltersDto) {
    return this.adminService.dashboard(query);
  }

  @Get('users')
  users(@Query() query: AdminUserFiltersDto) {
    return this.adminService.listUsers(query);
  }

  @Get('reports')
  reports(@Query('limit') limit?: number) {
    return this.adminService.listReports(limit ?? 40);
  }

  @Post('reports/:id/review')
  reviewReport(
    @CurrentUser() user: JwtUser,
    @Param('id') reportId: string,
    @Body() dto: ReviewReportDto,
  ) {
    return this.adminService.reviewReport(user.sub, reportId, dto);
  }

  @Get('configs')
  configs() {
    return this.adminService.listConfigs();
  }

  @Post('configs')
  upsertConfig(@Body() dto: UpdateConfigDto) {
    return this.adminService.upsertConfig(dto);
  }

  @Post('seed-demo')
  seedDemo() {
    return this.adminService.seedDemoData();
  }

  @Post('seed-bulk')
  seedBulk(@Body() dto: SeedBulkDto) {
    return this.adminService.seedBulkProfiles(dto.count);
  }
}
