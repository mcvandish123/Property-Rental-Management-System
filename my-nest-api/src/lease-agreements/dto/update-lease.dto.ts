import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { LeaseStatus } from '@prisma/client';

export const UpdateLeaseSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  monthlyRent: z.number().positive().optional(),
  securityDeposit: z.number().min(0).optional(),
  status: z.nativeEnum(LeaseStatus).optional(),
});

export class UpdateLeaseDto extends createZodDto(UpdateLeaseSchema) {}
