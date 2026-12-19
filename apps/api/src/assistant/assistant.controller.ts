import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { AuthCtx, Authenticated, RateLimit, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { AssistantService } from './assistant.service';

@Controller()
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Authenticated()
  @RateLimit('sensitive')
  @Post('assistant/ask')
  @HttpCode(200)
  ask(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.assistant.ask(ctx, body ?? {});
  }

  /** Help with the quality problems of one element: guidance and, when the model is connected, checked suggestions. Nothing is saved. */
  @RequirePermission('repo.read')
  @RateLimit('sensitive')
  @Post('assistant/element-help')
  @HttpCode(200)
  elementHelp(@Auth() ctx: AuthCtx, @Body() body: any) {
    return this.assistant.elementHelp(ctx, body ?? {});
  }
}
