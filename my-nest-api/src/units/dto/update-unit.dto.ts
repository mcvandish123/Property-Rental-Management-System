import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { UnitStatus } from '@prisma/client';

export const UpdateUnitSchema = z.object({
  unitNumber: z.string().min(1).optional(),
  floorNumber: z.number().int().min(0).optional(),
  monthlyRate: z.number().positive().optional(),
  status: z.nativeEnum(UnitStatus).optional(),
});

export class UpdateUnitDto extends createZodDto(UpdateUnitSchema) {}
