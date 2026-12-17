import { Body, Controller, Post, Param, Req, UseGuards, HttpCode } from '@nestjs/common';
import { IsIn, IsInt, Min } from 'class-validator';
import type { AuthenticatedRequest } from '../auth/authenticated-user.type';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { applyTestCheckout, type CheckoutAction } from './test-checkout';

class TestCheckoutDto {
  @IsIn(['purchase', 'subscribe', 'cancel']) action!: CheckoutAction;
  @IsInt() @Min(1) versionId!: number;
}

@UseGuards(JwtAuthGuard)
@Controller('me/research-test')
export class TestCheckoutController {
  constructor(private readonly prisma: PrismaService) {}
  @Post(':id')
  @HttpCode(204)
  async checkout(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: TestCheckoutDto,
  ) {
    await this.prisma.$transaction((tx) =>
      applyTestCheckout(tx, req.user.userId, id, dto.action, dto.versionId),
    );
  }
}
