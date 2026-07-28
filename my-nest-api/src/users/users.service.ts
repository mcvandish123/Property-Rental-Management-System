import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuditAction, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private auditLogsService: AuditLogsService,
  ) {}

  private selectFields = {
    id: true,
    email: true,
    firstName: true,
    lastName: true,
    phone: true,
    role: true,
    createdAt: true,
    updatedAt: true,
    deletedAt: true,
  };

  async create(dto: CreateUserDto, performedById: string) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        role: dto.role,
      },
      select: this.selectFields,
    });

    await this.auditLogsService.logAction(
      performedById,
      'User',
      user.id,
      AuditAction.CREATE,
      dto,
    );

    return user;
  }

  async findAll(roleFilter?: Role) {
    return this.prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(roleFilter ? { role: roleFilter } : {}),
      },
      select: this.selectFields,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: this.selectFields,
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

    return user;
  }

  async update(id: string, dto: UpdateUserDto, performedUser: { id: string; role: Role }) {
    if (performedUser.role !== Role.ADMIN && performedUser.id !== id) {
      throw new ForbiddenException('You can only update your own account');
    }

    await this.findOne(id);

    const updated = await this.prisma.user.update({
      where: { id },
      data: dto,
      select: this.selectFields,
    });

    await this.auditLogsService.logAction(
      performedUser.id,
      'User',
      id,
      AuditAction.UPDATE,
      dto,
    );

    return updated;
  }

  async remove(id: string, performedById: string) {
    await this.findOne(id);

    const deleted = await this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
      select: this.selectFields,
    });

    await this.auditLogsService.logAction(
      performedById,
      'User',
      id,
      AuditAction.DELETE,
      { softDelete: true },
    );

    return deleted;
  }
}
