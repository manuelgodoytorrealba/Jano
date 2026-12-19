import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('entity shop access (isolated local clone)', () => {
  let app: INestApplication;
  let db: PrismaService;
  const ids = ['shop-permissions-free', 'shop-permissions-pro', 'shop-permissions-admin'];
  const password = 'local-only-test-password';
  const prefix = '/api/admin/commerce/entity-shop';
  beforeAll(async () => {
    const dbUrl = new URL(process.env.DATABASE_URL || '');
    if (
      !['localhost', '127.0.0.1', 'db'].includes(dbUrl.hostname) ||
      dbUrl.pathname !== '/jano_shop_browser_test'
    )
      throw new Error('Requires the isolated local shop clone');
    const fixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = fixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
    db = app.get(PrismaService);
    const passwordHash = await bcrypt.hash(password, 10);
    for (const [index, id] of ids.entries())
      await db.user.create({
        data: {
          id,
          email: `${id}@example.test`,
          passwordHash,
          role: index === 2 ? 'ADMIN' : 'USER',
          plan: index === 1 ? 'PREMIUM' : 'FREE',
        },
      });
  });
  afterAll(async () => {
    if (db) await db.user.deleteMany({ where: { id: { in: ids } } });
    if (app) await app.close();
  });
  it('allows public reads without credentials and denies anonymous administration', async () => {
    await request(app.getHttpServer()).get('/api/entity-shop/abaporu').expect(200);
    await request(app.getHttpServer())
      .get(prefix + '/providers')
      .expect(401);
    await request(app.getHttpServer())
      .post(prefix + '/providers')
      .send({ name: 'X', domain: 'access.example.test', enabled: false })
      .expect(401);
  });
  it('denies both free and Pro users every administrative operation', async () => {
    for (const id of ids.slice(0, 2)) {
      const token = app
        .get(JwtService)
        .sign({ sub: id, email: `${id}@example.test`, role: 'USER', authVersion: 0 });
      const auth = `Bearer ${token}`;
      await request(app.getHttpServer())
        .get(prefix + '/providers')
        .set('Authorization', auth)
        .expect(403);
      await request(app.getHttpServer())
        .post(prefix + '/providers')
        .set('Authorization', auth)
        .send({ name: 'X', domain: 'access.example.test', enabled: false })
        .expect(403);
      await request(app.getHttpServer())
        .put(prefix + '/offers/unknown')
        .set('Authorization', auth)
        .send({})
        .expect(403);
      await request(app.getHttpServer())
        .put(prefix + '/associations')
        .set('Authorization', auth)
        .send({})
        .expect(403);
      await request(app.getHttpServer())
        .delete(prefix + '/associations/a/b')
        .set('Authorization', auth)
        .expect(403);
      await request(app.getHttpServer())
        .get('/api/entity-shop/abaporu')
        .set('Authorization', auth)
        .expect(200);
    }
  });
  it('accepts ADMIN and rejects an expired session', async () => {
    const jwt = app.get(JwtService);
    const payload = { sub: ids[2], email: `${ids[2]}@example.test`, role: 'ADMIN', authVersion: 0 };
    await request(app.getHttpServer())
      .get(prefix + '/providers')
      .set('Authorization', `Bearer ${jwt.sign(payload)}`)
      .expect(200);
    await request(app.getHttpServer())
      .get(prefix + '/providers')
      .set('Authorization', `Bearer ${jwt.sign(payload, { expiresIn: -1 })}`)
      .expect(401);
  });
});
