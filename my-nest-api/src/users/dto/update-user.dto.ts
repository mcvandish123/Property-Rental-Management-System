import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Role } from '@prisma/client';

export const UpdateUserSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  phone: z.string().optional(),
  role: z.nativeEnum(Role).optional(),
});

export class UpdateUserDto extends createZodDto(UpdateUserSchema) {}
