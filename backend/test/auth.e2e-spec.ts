import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as cookieParser from 'cookie-parser';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Auth + RBAC (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // CHAOS_ENABLED is forced to 'false' in test/jest-e2e-setup.ts (before modules load)
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    await prisma.patient.deleteMany({ where: { email: 'e2e@example.com' } });
    await app.close();
  });

  it('rejects unauthenticated access with 401', async () => {
    const res = await request(app.getHttpServer()).get('/patients').expect(401);
    expect(res.body).toMatchObject({ statusCode: 401, path: '/patients' });
    expect(res.body.error).toBeDefined();
    expect(res.body.timestamp).toBeDefined();
  });

  it('logs in and returns user + sets cookie', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@example.com', password: 'password123' })
      .expect(201);
    expect(res.body).toEqual({
      user: { email: 'admin@example.com', role: 'admin' },
    });
    expect(res.headers['set-cookie'][0]).toMatch(/access_token=.*HttpOnly/i);
  });

  it('forbids a user from creating a patient (403)', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/login')
      .send({ email: 'user@example.com', password: 'password123' })
      .expect(201);
    await agent
      .post('/patients')
      .send({
        firstName: 'A',
        lastName: 'B',
        email: 'a@b.com',
        phoneNumber: '12345',
        dob: '1990-01-01',
      })
      .expect(403);
  });

  it('allows an admin to create a patient (201)', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/login')
      .send({ email: 'admin@example.com', password: 'password123' })
      .expect(201);
    const res = await agent
      .post('/patients')
      .send({
        firstName: 'E2E',
        lastName: 'Tester',
        email: 'e2e@example.com',
        phoneNumber: '12345',
        dob: '1990-01-01',
      })
      .expect(201);
    expect(res.body.id).toBeDefined();
  });
});
