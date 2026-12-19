import { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AppSettingsController } from './app-settings.controller';
import { AppSettingsService } from './app-settings.service';

it('serves the Monarch geometry only to admins and prevents shared caching', async () => {
  let role = 'USER';
  const moduleRef = await Test.createTestingModule({
    controllers: [AppSettingsController],
    providers: [{ provide: AppSettingsService, useValue: {} }],
  })
    .overrideGuard(JwtAuthGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        ctx.switchToHttp().getRequest<{ user: { role: string } }>().user = { role };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  try {
    const get = () => request(app.getHttpServer()).get('/app-settings/background/monarch');
    await get().expect(403);
    role = 'ADMIN';
    const result = await get().expect(200).expect('Cache-Control', 'private, no-store');
    expect(result.body).toHaveProperty('cells');
  } finally {
    await app.close();
  }
});
