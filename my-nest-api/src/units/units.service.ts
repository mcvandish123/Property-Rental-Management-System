import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';
import { PropertiesService } from '../properties/properties.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction, Role, LeaseStatus } from '@prisma/client';

@Injectable()
export class UnitsService {
  constructor(
    private prisma: PrismaService,
    private propertiesService: PropertiesService,
    private auditLogsService: AuditLogsService,
  ) {}

  async create(propertyId: string, dto: CreateUnitDto, user: { id: string; role: Role }) {
    await this.propertiesService.findOne(propertyId, user);

    const unit = await this.prisma.unit.create({
      data: {
        unitNumber: dto.unitNumber,
        floorNumber: dto.floorNumber,
        monthlyRate: dto.monthlyRate,
        status: dto.status,
        propertyId,
      },
    });

    await this.auditLogsService.logAction(
      user.id,
      'Unit',
      unit.id,
      AuditAction.CREATE,
      { ...dto, propertyId },
    );

    return unit;
  }

  async findAllForProperty(propertyId: string, user: { id: string; role: Role }) {
    await this.propertiesService.findOne(propertyId, user);

    return this.prisma.unit.findMany({
      where: { propertyId },
      include: {
        leaseAgreements: {
          where: { status: LeaseStatus.ACTIVE, deletedAt: null },
          select: {
            id: true,
            tenant: { select: { id: true, email: true, firstName: true, lastName: true } },
          },
        },
      },
      orderBy: { unitNumber: 'asc' },
    });
  }

  async findOne(id: string, user: { id: string; role: Role }) {
    const unit = await this.prisma.unit.findUnique({
      where: { id },
      include: {
        property: {
          select: { id: true, name: true, ownerId: true },
        },
        leaseAgreements: {
          where: { deletedAt: null },
          include: {
            tenant: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!unit) {
      throw new NotFoundException(`Unit with ID ${id} not found`);
    }

    if (user.role === Role.OWNER && unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You do not own the property of this unit');
    }

    if (user.role === Role.TENANT) {
      const isTenantUnit = unit.leaseAgreements.some(
        (l) => l.tenant.id === user.id && l.status === LeaseStatus.ACTIVE,
      );
      if (!isTenantUnit) {
        throw new ForbiddenException('You are not a tenant of this unit');
      }
    }

    return unit;
  }

  async update(id: string, dto: UpdateUnitDto, user: { id: string; role: Role }) {
    const unit = await this.findOne(id, user);

    if (user.role !== Role.ADMIN && unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You can only update units in your properties');
    }

    const updated = await this.prisma.unit.update({
      where: { id },
      data: dto,
    });

    await this.auditLogsService.logAction(
      user.id,
      'Unit',
      id,
      AuditAction.UPDATE,
      dto,
    );

    return updated;
  }

  async remove(id: string, user: { id: string; role: Role }) {
    const unit = await this.findOne(id, user);

    if (user.role !== Role.ADMIN && unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You can only delete units in your properties');
    }

    const activeLease = await this.prisma.leaseAgreement.findFirst({
      where: { unitId: id, status: LeaseStatus.ACTIVE, deletedAt: null },
    });

    if (activeLease) {
      throw new BadRequestException('Cannot delete unit with an active lease agreement');
    }

    const deleted = await this.prisma.unit.delete({
      where: { id },
    });

    await this.auditLogsService.logAction(
      user.id,
      'Unit',
      id,
      AuditAction.DELETE,
      { unitNumber: unit.unitNumber },
    );

    return deleted;
  }
}
