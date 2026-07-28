import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { Role } from '@prisma/client';

export const CreateUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional(),
  role: z.nativeEnum(Role).optional().default(Role.TENANT),
});

export class CreateUserDto extends createZodDto(CreateUserSchema) {}
