import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { PaymentStatus } from '@prisma/client';

export const UpdatePaymentSchema = z.object({
  status: z.nativeEnum(PaymentStatus).optional(),
  referenceNumber: z.string().optional(),
});

export class UpdatePaymentDto extends createZodDto(UpdatePaymentSchema) {}
