import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { UnitStatus } from '@prisma/client';

export const CreateUnitSchema = z.object({
  unitNumber: z.string().min(1),
  floorNumber: z.number().int().min(0),
  monthlyRate: z.number().positive(),
  status: z.nativeEnum(UnitStatus).optional().default(UnitStatus.AVAILABLE),
});

export class CreateUnitDto extends createZodDto(CreateUnitSchema) {}
