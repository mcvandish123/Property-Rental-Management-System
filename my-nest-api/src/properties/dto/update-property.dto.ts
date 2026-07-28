import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const UpdatePropertySchema = z.object({
  name: z.string().min(1).optional(),
  address: z.string().min(1).optional(),
  city: z.string().min(1).optional(),
  description: z.string().optional(),
});

export class UpdatePropertyDto extends createZodDto(UpdatePropertySchema) {}
