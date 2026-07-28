import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateConcernDto } from './dto/create-concern.dto';
import { UpdateConcernDto } from './dto/update-concern.dto';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction, Role, ConcernStatus } from '@prisma/client';

@Injectable()
export class ConcernsService {
  constructor(
    private prisma: PrismaService,
    private auditLogsService: AuditLogsService,
  ) {}

  async create(dto: CreateConcernDto, user: { id: string; role: Role }) {
    const unit = await this.prisma.unit.findUnique({
      where: { id: dto.unitId },
      include: {
        property: true,
        leaseAgreements: {
          where: { tenantId: user.id, deletedAt: null },
        },
      },
    });

    if (!unit) {
      throw new NotFoundException(`Unit with ID ${dto.unitId} not found`);
    }

    if (user.role === Role.TENANT && unit.leaseAgreements.length === 0) {
      throw new ForbiddenException('You can only file concerns for your leased unit');
    }

    const concern = await this.prisma.concern.create({
      data: {
        unitId: dto.unitId,
        subject: dto.subject,
        description: dto.description,
        category: dto.category,
        priority: dto.priority,
        status: ConcernStatus.OPEN,
        filedById: user.id,
      },
      include: {
        unit: { include: { property: { select: { name: true } } } },
        filedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    await this.auditLogsService.logAction(
      user.id,
      'Concern',
      concern.id,
      AuditAction.CREATE,
      dto,
    );

    return concern;
  }

  async findAll(user: { id: string; role: Role }) {
    if (user.role === Role.ADMIN) {
      return this.prisma.concern.findMany({
        include: {
          unit: { select: { unitNumber: true, property: { select: { name: true } } } },
          filedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          assignedTo: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (user.role === Role.OWNER) {
      return this.prisma.concern.findMany({
        where: {
          unit: { property: { ownerId: user.id } },
        },
        include: {
          unit: { select: { unitNumber: true, property: { select: { name: true } } } },
          filedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
          assignedTo: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    // TENANT role
    return this.prisma.concern.findMany({
      where: { filedById: user.id },
      include: {
        unit: { select: { unitNumber: true, property: { select: { name: true } } } },
        assignedTo: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, user: { id: string; role: Role }) {
    const concern = await this.prisma.concern.findUnique({
      where: { id },
      include: {
        unit: { include: { property: true } },
        filedBy: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });

    if (!concern) {
      throw new NotFoundException(`Concern with ID ${id} not found`);
    }

    if (user.role === Role.OWNER && concern.unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You do not own the property for this concern');
    }

    if (user.role === Role.TENANT && concern.filedById !== user.id) {
      throw new ForbiddenException('You do not have access to this concern');
    }

    return concern;
  }

  async update(id: string, dto: UpdateConcernDto, user: { id: string; role: Role }) {
    const concern = await this.findOne(id, user);

    if (user.role === Role.TENANT) {
      throw new ForbiddenException('Tenants cannot update concern status or assignment');
    }

    if (user.role === Role.OWNER && concern.unit.property.ownerId !== user.id) {
      throw new ForbiddenException('You can only update concerns for your properties');
    }

    const dataToUpdate: any = { ...dto };
    if (
      dto.status &&
      (dto.status === ConcernStatus.RESOLVED || dto.status === ConcernStatus.CLOSED)
    ) {
      dataToUpdate.resolvedAt = new Date();
    }

    const updated = await this.prisma.concern.update({
      where: { id },
      data: dataToUpdate,
      include: {
        unit: { select: { unitNumber: true, property: { select: { name: true } } } },
        filedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
        assignedTo: { select: { id: true, firstName: true, lastName: true } },
      },
    });

    await this.auditLogsService.logAction(
      user.id,
      'Concern',
      id,
      AuditAction.UPDATE,
      dto,
    );

    return updated;
  }
}
