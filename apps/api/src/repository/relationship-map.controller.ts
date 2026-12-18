import { Controller, Get } from '@nestjs/common';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { RelationshipMapService } from './relationship-map.service';

@Controller('relationship-map')
export class RelationshipMapController {
  constructor(private readonly map: RelationshipMapService) {}

  /** Every relationship with its two ends (type, layer, owning department): the page groups and filters them. */
  @RequirePermission('repo.read')
  @Get()
  overview(@Auth() ctx: AuthCtx) {
    return this.map.overview(ctx);
  }

  /** The elements that have no relationship, with their maker, responsible department and the likely reason. */
  @RequirePermission('repo.read')
  @Get('unconnected')
  unconnected(@Auth() ctx: AuthCtx) {
    return this.map.unconnected(ctx);
  }
}
