import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { PaymentMethod, PaymentStatus } from '@prisma/client';

export const CreatePaymentSchema = z.object({
  leaseAgreementId: z.string().uuid(),
  amount: z.number().positive(),
  paymentDate: z.string(),
  coveragePeriodStart: z.string(),
  coveragePeriodEnd: z.string(),
  method: z.nativeEnum(PaymentMethod),
  referenceNumber: z.string().optional(),
  status: z.nativeEnum(PaymentStatus).optional().default(PaymentStatus.PENDING),
});

export class CreatePaymentDto extends createZodDto(CreatePaymentSchema) {}
