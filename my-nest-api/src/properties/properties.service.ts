import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction, Role, LeaseStatus } from '@prisma/client';

@Injectable()
export class PropertiesService {
  constructor(
    private prisma: PrismaService,
    private auditLogsService: AuditLogsService,
  ) {}

  async create(dto: CreatePropertyDto, user: { id: string; role: Role }) {
    let ownerId = user.id;

    if (user.role === Role.ADMIN && dto.ownerId) {
      ownerId = dto.ownerId;
    }

    const property = await this.prisma.property.create({
      data: {
        name: dto.name,
        address: dto.address,
        city: dto.city,
        description: dto.description,
        ownerId,
      },
      include: {
        owner: {
          select: { id: true, email: true, firstName: true, lastName: true },
        },
      },
    });

    await this.auditLogsService.logAction(
      user.id,
      'Property',
      property.id,
      AuditAction.CREATE,
      dto,
    );

    return property;
  }

  async findAll(user: { id: string; role: Role }) {
    if (user.role === Role.ADMIN) {
      return this.prisma.property.findMany({
        include: {
          owner: { select: { id: true, email: true, firstName: true, lastName: true } },
          _count: { select: { units: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (user.role === Role.OWNER) {
      return this.prisma.property.findMany({
        where: { ownerId: user.id },
        include: {
          _count: { select: { units: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    // TENANT role: properties where tenant has a lease
    return this.prisma.property.findMany({
      where: {
        units: {
          some: {
            leaseAgreements: {
              some: {
                tenantId: user.id,
                deletedAt: null,
              },
            },
          },
        },
      },
      include: {
        units: {
          where: {
            leaseAgreements: {
              some: { tenantId: user.id, deletedAt: null },
            },
          },
        },
      },
    });
  }

  async findOne(id: string, user: { id: string; role: Role }) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
        units: true,
      },
    });

    if (!property) {
      throw new NotFoundException(`Property with ID ${id} not found`);
    }

    if (user.role === Role.OWNER && property.ownerId !== user.id) {
      throw new ForbiddenException('You do not own this property');
    }

    return property;
  }

  async update(id: string, dto: UpdatePropertyDto, user: { id: string; role: Role }) {
    const property = await this.findOne(id, user);

    if (user.role !== Role.ADMIN && property.ownerId !== user.id) {
      throw new ForbiddenException('You can only update properties you own');
    }

    const updated = await this.prisma.property.update({
      where: { id },
      data: dto,
      include: { owner: { select: { id: true, email: true, firstName: true, lastName: true } } },
    });

    await this.auditLogsService.logAction(
      user.id,
      'Property',
      id,
      AuditAction.UPDATE,
      dto,
    );

    return updated;
  }

  async remove(id: string, user: { id: string; role: Role }) {
    const property = await this.findOne(id, user);

    if (user.role !== Role.ADMIN && property.ownerId !== user.id) {
      throw new ForbiddenException('You can only delete properties you own');
    }

    // Check for active lease agreements in any unit of this property
    const activeLeases = await this.prisma.leaseAgreement.count({
      where: {
        unit: { propertyId: id },
        status: LeaseStatus.ACTIVE,
        deletedAt: null,
      },
    });

    if (activeLeases > 0) {
      throw new BadRequestException('Cannot delete property with active lease agreements');
    }

    const deleted = await this.prisma.property.delete({
      where: { id },
    });

    await this.auditLogsService.logAction(
      user.id,
      'Property',
      id,
      AuditAction.DELETE,
      { propertyName: property.name },
    );

    return deleted;
  }
}
