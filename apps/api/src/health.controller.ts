import { Controller, Get } from '@nestjs/common';
import { Public } from './common/auth-context';
import { DbService } from './db/db.service';

@Controller()
export class HealthController {
  constructor(private readonly db: DbService) {}

  @Public()
  @Get('health')
  async health() {
    await this.db.tx(null, (q) => q.query('select 1'));
    return { status: 'ok', engine: this.db.engine };
  }
}
