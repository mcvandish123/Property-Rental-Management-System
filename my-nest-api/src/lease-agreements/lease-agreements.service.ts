import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLeaseDto } from './dto/create-lease.dto';
import { UpdateLeaseDto } from './dto/update-lease.dto';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction, Role, LeaseStatus, UnitStatus } from '@prisma/client';

@Injectable()
export class LeaseAgreementsService {
  constructor(
    private prisma: PrismaService,
    private auditLogsService: AuditLogsService,
  ) {}

  async create(dto: CreateLeaseDto, user: { id: string; role: Role }) {
    // 1. Check unit existence & ownership
    const unit = await this.prisma.unit.findUnique({
      where: { id: dto.unitId },
      include: { property: true },
    });

    if (!unit) {
      throw new NotFoundException(`Unit with ID ${dto.unitId} not found`);
    }

    if (user.role === Role.OWNER && unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You do not own the property for this unit');
    }

    // 2. Check tenant existence & role
    const tenant = await this.prisma.user.findFirst({
      where: { id: dto.tenantId, deletedAt: null },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant with ID ${dto.tenantId} not found`);
    }

    // 3. Check existing active lease
    const activeLease = await this.prisma.leaseAgreement.findFirst({
      where: {
        unitId: dto.unitId,
        status: LeaseStatus.ACTIVE,
        deletedAt: null,
      },
    });

    if (activeLease) {
      throw new BadRequestException('Unit already has an active lease agreement');
    }

    // 4. Create lease & mark unit occupied
    const [lease] = await this.prisma.$transaction([
      this.prisma.leaseAgreement.create({
        data: {
          unitId: dto.unitId,
          tenantId: dto.tenantId,
          startDate: new Date(dto.startDate),
          endDate: new Date(dto.endDate),
          monthlyRent: dto.monthlyRent,
          securityDeposit: dto.securityDeposit,
          status: LeaseStatus.ACTIVE,
        },
        include: {
          unit: { include: { property: true } },
          tenant: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
      }),
      this.prisma.unit.update({
        where: { id: dto.unitId },
        data: { status: UnitStatus.OCCUPIED },
      }),
    ]);

    await this.auditLogsService.logAction(
      user.id,
      'LeaseAgreement',
      lease.id,
      AuditAction.CREATE,
      dto,
    );

    return lease;
  }

  async findAll(user: { id: string; role: Role }) {
    if (user.role === Role.ADMIN) {
      return this.prisma.leaseAgreement.findMany({
        where: { deletedAt: null },
        include: {
          unit: { include: { property: { select: { id: true, name: true } } } },
          tenant: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (user.role === Role.OWNER) {
      return this.prisma.leaseAgreement.findMany({
        where: {
          deletedAt: null,
          unit: { property: { ownerId: user.id } },
        },
        include: {
          unit: { include: { property: { select: { id: true, name: true } } } },
          tenant: { select: { id: true, email: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    // TENANT role
    return this.prisma.leaseAgreement.findMany({
      where: {
        tenantId: user.id,
        deletedAt: null,
      },
      include: {
        unit: { include: { property: { select: { id: true, name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, user: { id: string; role: Role }) {
    const lease = await this.prisma.leaseAgreement.findFirst({
      where: { id, deletedAt: null },
      include: {
        unit: { include: { property: { select: { id: true, name: true, ownerId: true } } } },
        tenant: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
        payments: true,
      },
    });

    if (!lease) {
      throw new NotFoundException(`Lease agreement with ID ${id} not found`);
    }

    if (user.role === Role.OWNER && lease.unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You do not own the property for this lease');
    }

    if (user.role === Role.TENANT && lease.tenantId !== user.id) {
      throw new ForbiddenException('You are not a party to this lease agreement');
    }

    return lease;
  }

  async update(id: string, dto: UpdateLeaseDto, user: { id: string; role: Role }) {
    const lease = await this.findOne(id, user);

    if (user.role !== Role.ADMIN && lease.unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You can only update leases for your properties');
    }

    const dataToUpdate: any = {};
    if (dto.startDate) dataToUpdate.startDate = new Date(dto.startDate);
    if (dto.endDate) dataToUpdate.endDate = new Date(dto.endDate);
    if (dto.monthlyRent !== undefined) dataToUpdate.monthlyRent = dto.monthlyRent;
    if (dto.securityDeposit !== undefined) dataToUpdate.securityDeposit = dto.securityDeposit;
    if (dto.status) dataToUpdate.status = dto.status;

    const updated = await this.prisma.leaseAgreement.update({
      where: { id },
      data: dataToUpdate,
      include: {
        unit: { include: { property: true } },
        tenant: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
    });

    // If status changed to EXPIRED or TERMINATED, mark unit AVAILABLE if no other active leases
    if (dto.status && dto.status !== LeaseStatus.ACTIVE) {
      await this.prisma.unit.update({
        where: { id: lease.unitId },
        data: { status: UnitStatus.AVAILABLE },
      });
    }

    await this.auditLogsService.logAction(
      user.id,
      'LeaseAgreement',
      id,
      AuditAction.UPDATE,
      dto,
    );

    return updated;
  }

  async remove(id: string, user: { id: string; role: Role }) {
    const lease = await this.findOne(id, user);

    if (user.role !== Role.ADMIN && lease.unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You can only delete leases for your properties');
    }

    const softDeleted = await this.prisma.leaseAgreement.update({
      where: { id },
      data: { deletedAt: new Date(), status: LeaseStatus.TERMINATED },
    });

    await this.prisma.unit.update({
      where: { id: lease.unitId },
      data: { status: UnitStatus.AVAILABLE },
    });

    await this.auditLogsService.logAction(
      user.id,
      'LeaseAgreement',
      id,
      AuditAction.DELETE,
      { softDelete: true },
    );

    return softDeleted;
  }
}
