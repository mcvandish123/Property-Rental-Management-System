import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ZodValidationPipe } from 'nestjs-zod';
import { Role, ConcernStatus, PaymentStatus } from '@prisma/client';

describe('Property Rental Management System E2E Flow', () => {
  let app: INestApplication;

  let adminToken: string;
  let ownerToken: string;
  let tenantToken: string;

  let adminId: string;
  let ownerId: string;
  let tenantId: string;

  let propertyId: string;
  let unitId: string;
  let leaseId: string;
  let paymentId: string;
  let concernId: string;

  const timestamp = Date.now();
  const adminEmail = `admin_${timestamp}@test.com`;
  const ownerEmail = `owner_${timestamp}@test.com`;
  const tenantEmail = `tenant_${timestamp}@test.com`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ZodValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Authentication & User Setup', () => {
    it('should register an Admin user', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: adminEmail,
          password: 'Password123!',
          firstName: 'Admin',
          lastName: 'User',
          role: Role.ADMIN,
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.email).toBe(adminEmail);
      adminId = res.body.id;
    });

    it('should register an Owner user', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: ownerEmail,
          password: 'Password123!',
          firstName: 'Owner',
          lastName: 'User',
          role: Role.OWNER,
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      ownerId = res.body.id;
    });

    it('should register a Tenant user', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: tenantEmail,
          password: 'Password123!',
          firstName: 'Tenant',
          lastName: 'User',
          role: Role.TENANT,
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      tenantId = res.body.id;
    });

    it('should login users and issue JWT access tokens', async () => {
      const adminLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: adminEmail, password: 'Password123!' })
        .expect(201);
      adminToken = adminLogin.body.accessToken;

      const ownerLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: ownerEmail, password: 'Password123!' })
        .expect(201);
      ownerToken = ownerLogin.body.accessToken;

      const tenantLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: tenantEmail, password: 'Password123!' })
        .expect(201);
      tenantToken = tenantLogin.body.accessToken;

      expect(adminToken).toBeDefined();
      expect(ownerToken).toBeDefined();
      expect(tenantToken).toBeDefined();
    });
  });

  describe('2. Authorization & RBAC Checks', () => {
    it('should forbid TENANT from creating a property', async () => {
      await request(app.getHttpServer())
        .post('/properties')
        .set('Authorization', `Bearer ${tenantToken}`)
        .send({
          name: 'Unauthorized Villa',
          address: '123 Fake St',
          city: 'Metropolis',
        })
        .expect(403);
    });

    it('should forbid TENANT from accessing audit logs', async () => {
      await request(app.getHttpServer())
        .get('/audit-logs')
        .set('Authorization', `Bearer ${tenantToken}`)
        .expect(403);
    });
  });

  describe('3. Property & Unit Management', () => {
    it('should allow OWNER to create a property', async () => {
      const res = await request(app.getHttpServer())
        .post('/properties')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Sunset Towers',
          address: '100 Ocean Drive',
          city: 'Miami',
          description: 'Luxury beachfront apartments',
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.name).toBe('Sunset Towers');
      propertyId = res.body.id;
    });

    it('should allow OWNER to add a unit to their property', async () => {
      const res = await request(app.getHttpServer())
        .post(`/properties/${propertyId}/units`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          unitNumber: '101A',
          floorNumber: 1,
          monthlyRate: 1500,
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.unitNumber).toBe('101A');
      unitId = res.body.id;
    });
  });

  describe('4. Lease Agreement Management', () => {
    it('should allow OWNER to create a lease agreement for tenant', async () => {
      const res = await request(app.getHttpServer())
        .post('/lease-agreements')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          unitId,
          tenantId,
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          monthlyRent: 1500,
          securityDeposit: 3000,
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.unitId).toBe(unitId);
      leaseId = res.body.id;
    });

    it('should reject creating a second active lease on the same unit', async () => {
      await request(app.getHttpServer())
        .post('/lease-agreements')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          unitId,
          tenantId,
          startDate: '2026-08-01',
          endDate: '2027-07-31',
          monthlyRent: 1500,
          securityDeposit: 3000,
        })
        .expect(400);
    });
  });

  describe('5. Payments & Maintenance Concerns', () => {
    it('should allow TENANT to submit a payment entry', async () => {
      const res = await request(app.getHttpServer())
        .post('/payments')
        .set('Authorization', `Bearer ${tenantToken}`)
        .send({
          leaseAgreementId: leaseId,
          amount: 1500,
          paymentDate: '2026-08-01',
          coveragePeriodStart: '2026-08-01',
          coveragePeriodEnd: '2026-08-31',
          method: 'BANK_TRANSFER',
          referenceNumber: 'REF123456',
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.status).toBe(PaymentStatus.PENDING);
      paymentId = res.body.id;
    });

    it('should allow OWNER to verify the payment', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/payments/${paymentId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ status: PaymentStatus.VERIFIED })
        .expect(200);

      expect(res.body.status).toBe(PaymentStatus.VERIFIED);
    });

    it('should allow TENANT to file a maintenance concern for their unit', async () => {
      const res = await request(app.getHttpServer())
        .post('/concerns')
        .set('Authorization', `Bearer ${tenantToken}`)
        .send({
          unitId,
          subject: 'Leaky Faucet',
          description: 'Bathroom sink faucet is leaking continuously.',
          category: 'MAINTENANCE',
          priority: 'MEDIUM',
        })
        .expect(201);

      expect(res.body).toHaveProperty('id');
      expect(res.body.status).toBe(ConcernStatus.OPEN);
      concernId = res.body.id;
    });

    it('should allow OWNER to resolve the concern', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/concerns/${concernId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ status: ConcernStatus.RESOLVED })
        .expect(200);

      expect(res.body.status).toBe(ConcernStatus.RESOLVED);
      expect(res.body.resolvedAt).toBeDefined();
    });
  });

  describe('6. Dashboard & Audit Trail', () => {
    it('should return role-aware summary for ADMIN', async () => {
      const res = await request(app.getHttpServer())
        .get('/dashboard/summary')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.role).toBe(Role.ADMIN);
      expect(res.body.totalProperties).toBeGreaterThanOrEqual(1);
    });

    it('should return audit logs for ADMIN', async () => {
      const res = await request(app.getHttpServer())
        .get('/audit-logs')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });
  });
});
