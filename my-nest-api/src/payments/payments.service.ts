import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction, Role, PaymentStatus } from '@prisma/client';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    private auditLogsService: AuditLogsService,
  ) {}

  async create(dto: CreatePaymentDto, user: { id: string; role: Role }) {
    const lease = await this.prisma.leaseAgreement.findFirst({
      where: { id: dto.leaseAgreementId, deletedAt: null },
      include: { unit: { include: { property: true } } },
    });

    if (!lease) {
      throw new NotFoundException(`Lease agreement with ID ${dto.leaseAgreementId} not found`);
    }

    if (user.role === Role.TENANT && lease.tenantId !== user.id) {
      throw new ForbiddenException('You can only record payments for your own lease');
    }

    if (user.role === Role.OWNER && lease.unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You do not own the property for this lease');
    }

    // Default status if tenant creates it is PENDING
    const initialStatus = user.role === Role.TENANT ? PaymentStatus.PENDING : (dto.status || PaymentStatus.PENDING);

    const payment = await this.prisma.payment.create({
      data: {
        amount: dto.amount,
        paymentDate: new Date(dto.paymentDate),
        coveragePeriodStart: new Date(dto.coveragePeriodStart),
        coveragePeriodEnd: new Date(dto.coveragePeriodEnd),
        method: dto.method,
        referenceNumber: dto.referenceNumber,
        status: initialStatus,
        leaseAgreementId: dto.leaseAgreementId,
        recordedById: user.id,
      },
      include: {
        leaseAgreement: {
          include: {
            unit: { select: { unitNumber: true, property: { select: { name: true } } } },
            tenant: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        },
        recordedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
      },
    });

    await this.auditLogsService.logAction(
      user.id,
      'Payment',
      payment.id,
      AuditAction.CREATE,
      dto,
    );

    return payment;
  }

  async findAll(user: { id: string; role: Role }) {
    if (user.role === Role.ADMIN) {
      return this.prisma.payment.findMany({
        include: {
          leaseAgreement: {
            include: {
              unit: { select: { unitNumber: true, property: { select: { name: true } } } },
              tenant: { select: { id: true, firstName: true, lastName: true, email: true } },
            },
          },
          recordedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (user.role === Role.OWNER) {
      return this.prisma.payment.findMany({
        where: {
          leaseAgreement: {
            unit: { property: { ownerId: user.id } },
          },
        },
        include: {
          leaseAgreement: {
            include: {
              unit: { select: { unitNumber: true, property: { select: { name: true } } } },
              tenant: { select: { id: true, firstName: true, lastName: true, email: true } },
            },
          },
          recordedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    // TENANT role
    return this.prisma.payment.findMany({
      where: {
        leaseAgreement: { tenantId: user.id },
      },
      include: {
        leaseAgreement: {
          include: {
            unit: { select: { unitNumber: true, property: { select: { name: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, user: { id: string; role: Role }) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: {
        leaseAgreement: {
          include: {
            unit: { include: { property: true } },
            tenant: { select: { id: true, firstName: true, lastName: true, email: true } },
          },
        },
        recordedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
      },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID ${id} not found`);
    }

    if (user.role === Role.OWNER && payment.leaseAgreement.unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You do not own the property for this payment');
    }

    if (user.role === Role.TENANT && payment.leaseAgreement.tenantId !== user.id) {
      throw new ForbiddenException('You do not have access to this payment');
    }

    return payment;
  }

  async update(id: string, dto: UpdatePaymentDto, user: { id: string; role: Role }) {
    const payment = await this.findOne(id, user);

    if (user.role === Role.TENANT) {
      throw new ForbiddenException('Tenants cannot update payment statuses');
    }

    if (user.role === Role.OWNER && payment.leaseAgreement.unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You can only update payments for your properties');
    }

    const updated = await this.prisma.payment.update({
      where: { id },
      data: dto,
    });

    await this.auditLogsService.logAction(
      user.id,
      'Payment',
      id,
      AuditAction.UPDATE,
      dto,
    );

    return updated;
  }
}
