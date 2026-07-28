import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role, LeaseStatus, PaymentStatus, ConcernStatus, UnitStatus } from '@prisma/client';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getSummary(user: { id: string; role: Role }) {
    if (user.role === Role.ADMIN) {
      const [
        totalProperties,
        totalUnits,
        occupiedUnits,
        totalTenants,
        activeLeases,
        pendingPayments,
        openConcerns,
      ] = await Promise.all([
        this.prisma.property.count(),
        this.prisma.unit.count(),
        this.prisma.unit.count({ where: { status: UnitStatus.OCCUPIED } }),
        this.prisma.user.count({ where: { role: Role.TENANT, deletedAt: null } }),
        this.prisma.leaseAgreement.count({ where: { status: LeaseStatus.ACTIVE, deletedAt: null } }),
        this.prisma.payment.count({ where: { status: PaymentStatus.PENDING } }),
        this.prisma.concern.count({ where: { status: ConcernStatus.OPEN } }),
      ]);

      return {
        role: user.role,
        totalProperties,
        totalUnits,
        occupiedUnits,
        totalTenants,
        activeLeases,
        pendingPayments,
        openConcerns,
      };
    }

    if (user.role === Role.OWNER) {
      const propertyWhere = { ownerId: user.id };
      const [
        totalProperties,
        totalUnits,
        occupiedUnits,
        activeLeases,
        pendingPayments,
        openConcerns,
      ] = await Promise.all([
        this.prisma.property.count({ where: propertyWhere }),
        this.prisma.unit.count({ where: { property: propertyWhere } }),
        this.prisma.unit.count({ where: { property: propertyWhere, status: UnitStatus.OCCUPIED } }),
        this.prisma.leaseAgreement.count({
          where: { unit: { property: propertyWhere }, status: LeaseStatus.ACTIVE, deletedAt: null },
        }),
        this.prisma.payment.count({
          where: { leaseAgreement: { unit: { property: propertyWhere } }, status: PaymentStatus.PENDING },
        }),
        this.prisma.concern.count({
          where: { unit: { property: propertyWhere }, status: ConcernStatus.OPEN },
        }),
      ]);

      return {
        role: user.role,
        totalProperties,
        totalUnits,
        occupiedUnits,
        activeLeases,
        pendingPayments,
        openConcerns,
      };
    }

    // TENANT role
    const [activeLeasesCount, pendingPaymentsCount, openConcernsCount] = await Promise.all([
      this.prisma.leaseAgreement.count({
        where: { tenantId: user.id, status: LeaseStatus.ACTIVE, deletedAt: null },
      }),
      this.prisma.payment.count({
        where: { leaseAgreement: { tenantId: user.id }, status: PaymentStatus.PENDING },
      }),
      this.prisma.concern.count({
        where: { filedById: user.id, status: ConcernStatus.OPEN },
      }),
    ]);

    return {
      role: user.role,
      activeLeasesCount,
      pendingPaymentsCount,
      openConcernsCount,
    };
  }
}
