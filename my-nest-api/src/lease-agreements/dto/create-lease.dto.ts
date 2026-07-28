import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const CreateLeaseSchema = z.object({
  unitId: z.string().uuid(),
  tenantId: z.string().uuid(),
  startDate: z.string(),
  endDate: z.string(),
  monthlyRent: z.number().positive(),
  securityDeposit: z.number().min(0),
});

export class CreateLeaseDto extends createZodDto(CreateLeaseSchema) {}
