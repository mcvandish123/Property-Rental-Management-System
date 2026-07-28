import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { UnitsService } from './units.service';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller()
export class UnitsController {
  constructor(private readonly unitsService: UnitsService) {}

  @Post('properties/:propertyId/units')
  @Roles(Role.ADMIN, Role.OWNER)
  create(
    @Param('propertyId') propertyId: string,
    @Body() dto: CreateUnitDto,
    @CurrentUser() user: any,
  ) {
    return this.unitsService.create(propertyId, dto, user);
  }

  @Get('properties/:propertyId/units')
  findAllForProperty(@Param('propertyId') propertyId: string, @CurrentUser() user: any) {
    return this.unitsService.findAllForProperty(propertyId, user);
  }

  @Get('units/:id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.unitsService.findOne(id, user);
  }

  @Patch('units/:id')
  @Roles(Role.ADMIN, Role.OWNER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateUnitDto,
    @CurrentUser() user: any,
  ) {
    return this.unitsService.update(id, dto, user);
  }

  @Delete('units/:id')
  @Roles(Role.ADMIN, Role.OWNER)
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.unitsService.remove(id, user);
  }
}
