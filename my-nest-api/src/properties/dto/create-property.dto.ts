import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const CreatePropertySchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
  city: z.string().min(1),
  description: z.string().optional(),
  ownerId: z.string().uuid().optional(),
});

export class CreatePropertyDto extends createZodDto(CreatePropertySchema) {}
