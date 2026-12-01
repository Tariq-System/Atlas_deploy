import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { AuthCtx, Authenticated, RateLimit } from '../common/auth-context';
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
}
