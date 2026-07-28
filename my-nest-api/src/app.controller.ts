import { Controller, Get } from '@nestjs/common';
import { Public } from './common/decorators/public.decorator';

@Controller()
export class AppController {
  @Public()
  @Get('health')
  getHealth() {
    return {
      status: 'online',
      name: 'Property Rental Management API',
      version: '1.0.0',
    };
  }
}
