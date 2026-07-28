import { Module } from '@nestjs/common';
import { ConcernsService } from './concerns.service';
import { ConcernsController } from './concerns.controller';

@Module({
  controllers: [ConcernsController],
  providers: [ConcernsService],
  exports: [ConcernsService],
})
export class ConcernsModule {}
