import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditAction } from '@prisma/client';

@Injectable()
export class AuditLogsService {
  constructor(private prisma: PrismaService) {}

  async logAction(
    performedById: string,
    entity: string,
    entityId: string,
    action: AuditAction,
    changes?: any,
  ) {
    return this.prisma.auditLog.create({
      data: {
        performedById,
        entity,
        entityId,
        action,
        changes: changes ? JSON.parse(JSON.stringify(changes)) : null,
      },
    });
  }

  async findAll(params?: { entity?: string; performedById?: string }) {
    const { entity, performedById } = params || {};
    return this.prisma.auditLog.findMany({
      where: {
        ...(entity ? { entity } : {}),
        ...(performedById ? { performedById } : {}),
      },
      include: {
        performedBy: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
