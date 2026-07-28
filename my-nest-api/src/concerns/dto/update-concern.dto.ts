import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ConcernPriority, ConcernStatus } from '@prisma/client';

export const UpdateConcernSchema = z.object({
  status: z.nativeEnum(ConcernStatus).optional(),
  priority: z.nativeEnum(ConcernPriority).optional(),
  assignedToId: z.string().uuid().nullable().optional(),
});

export class UpdateConcernDto extends createZodDto(UpdateConcernSchema) {}
