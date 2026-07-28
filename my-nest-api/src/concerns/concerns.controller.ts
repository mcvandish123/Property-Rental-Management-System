import { Controller, Get, Post, Body, Patch, Param } from '@nestjs/common';
import { ConcernsService } from './concerns.service';
import { CreateConcernDto } from './dto/create-concern.dto';
import { UpdateConcernDto } from './dto/update-concern.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('concerns')
export class ConcernsController {
  constructor(private readonly concernsService: ConcernsService) {}

  @Post()
  create(@Body() dto: CreateConcernDto, @CurrentUser() user: any) {
    return this.concernsService.create(dto, user);
  }

  @Get()
  findAll(@CurrentUser() user: any) {
    return this.concernsService.findAll(user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.concernsService.findOne(id, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.OWNER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateConcernDto,
    @CurrentUser() user: any,
  ) {
    return this.concernsService.update(id, dto, user);
  }
}
