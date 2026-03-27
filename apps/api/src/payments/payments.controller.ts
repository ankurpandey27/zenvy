import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import {
  CurrentUser,
  JwtUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CreateMatchUnlockPaymentDto } from './dto/create-match-unlock-payment.dto';
import { PaymentsService } from './payments.service';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('match-unlock/link')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  createMatchUnlockLink(
    @CurrentUser() user: JwtUser,
    @Body() dto: CreateMatchUnlockPaymentDto,
  ) {
    return this.paymentsService.createMatchUnlockPaymentLink(user.sub, dto);
  }

  @Get(':id')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  status(@CurrentUser() user: JwtUser, @Param('id') paymentId: string) {
    return this.paymentsService.getPaymentStatus(user.sub, paymentId);
  }

  @Post('webhook')
  webhook(
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Req() req: Request & { rawBody?: Buffer },
  ) {
    return this.paymentsService.processWebhook(
      signature,
      req.rawBody,
      req.body,
    );
  }
}
