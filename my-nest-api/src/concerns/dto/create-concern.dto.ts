import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ConcernCategory, ConcernPriority } from '@prisma/client';

export const CreateConcernSchema = z.object({
  unitId: z.string().uuid(),
  subject: z.string().min(1),
  description: z.string().min(1),
  category: z.nativeEnum(ConcernCategory).optional().default(ConcernCategory.MAINTENANCE),
  priority: z.nativeEnum(ConcernPriority).optional().default(ConcernPriority.MEDIUM),
});

export class CreateConcernDto extends createZodDto(CreateConcernSchema) {}
