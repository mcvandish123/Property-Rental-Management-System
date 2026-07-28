import { Module } from '@nestjs/common';
import { LeaseAgreementsService } from './lease-agreements.service';
import { LeaseAgreementsController } from './lease-agreements.controller';

@Module({
  controllers: [LeaseAgreementsController],
  providers: [LeaseAgreementsService],
  exports: [LeaseAgreementsService],
})
export class LeaseAgreementsModule {}
