import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { LeaseAgreementsService } from './lease-agreements.service';
import { CreateLeaseDto } from './dto/create-lease.dto';
import { UpdateLeaseDto } from './dto/update-lease.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('lease-agreements')
export class LeaseAgreementsController {
  constructor(private readonly leaseAgreementsService: LeaseAgreementsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.OWNER)
  create(@Body() dto: CreateLeaseDto, @CurrentUser() user: any) {
    return this.leaseAgreementsService.create(dto, user);
  }

  @Get()
  findAll(@CurrentUser() user: any) {
    return this.leaseAgreementsService.findAll(user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.leaseAgreementsService.findOne(id, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.OWNER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateLeaseDto,
    @CurrentUser() user: any,
  ) {
    return this.leaseAgreementsService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.OWNER)
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.leaseAgreementsService.remove(id, user);
  }
}
