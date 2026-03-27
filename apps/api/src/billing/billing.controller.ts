import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import {
  CurrentUser,
  JwtUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BillingService } from './billing.service';
import { PurchaseCreditsDto } from './dto/purchase-credits.dto';

@ApiTags('billing')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('wallet')
  wallet(@CurrentUser() user: JwtUser) {
    return this.billingService.getWallet(user.sub);
  }

  @Get('subscription')
  subscription(@CurrentUser() user: JwtUser) {
    return this.billingService.getSubscription(user.sub);
  }

  @Post('purchase')
  purchase(@CurrentUser() user: JwtUser, @Body() dto: PurchaseCreditsDto) {
    return this.billingService.purchase(user.sub, dto);
  }
}
