import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthCtx } from '../common/auth-context';
import { AppConfig, CONFIG } from '../config';
import { badGateway, badRequest, forbidden, unavailable } from '../errors';

/** Languages the voice button offers; Deepgram's Nova-3 model covers all three. */
export const STT_LANGUAGES = ['ar', 'en', 'fr'] as const;
/** Largest recording accepted (the page stops at 90 seconds, far below this). */
export const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
/** Longest text one recording may add to a description. */
const MAX_TRANSCRIPT = 4000;

/**
 * Speech to text for Smart create: the recorded audio is sent to a Deepgram-compatible API and only the text comes back.
 * The key stays on the server; the audio is not stored, only its size and language are written to the audit log.
 */
@Injectable()
export class SttService {
  constructor(
    @Inject(CONFIG) private readonly config: AppConfig,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
  ) {}

  get enabled(): boolean {
    return this.config.sttEnabled && !!this.config.sttKey;
  }

  async transcribe(ctx: AuthCtx, audio: unknown, contentType: string | undefined, language: string | undefined): Promise<{ text: string; language: string; seconds: number | null }> {
    // the manager of a department dictates the description of a project request: the voice button is not only for Smart create
    if (!this.auth.allows(ctx.role, ctx.username, 'changeset.create') && !this.auth.allows(ctx.role, ctx.username, 'dept.request')) throw forbidden('forbidden');
    if (!this.enabled) throw unavailable('stt_off');
    const lang = (STT_LANGUAGES as readonly string[]).includes(String(language)) ? String(language) : 'ar';
    if (!Buffer.isBuffer(audio) || audio.length === 0) throw badRequest('audio_empty');
    if (audio.length > MAX_AUDIO_BYTES) throw badRequest('audio_too_large');
    const type = (contentType ?? '').split(';')[0].trim().toLowerCase();
    if (type && !/^(audio|video)\/(webm|ogg|mp4|mpeg|wav|x-wav|wave|mp3|aac|x-m4a|flac)$/.test(type)) throw badRequest('audio_type');
    const url = `${this.config.sttUrl}/v1/listen?model=${encodeURIComponent(this.config.sttModel)}&language=${lang}&smart_format=true&punctuate=true`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { authorization: `Token ${this.config.sttKey}`, 'content-type': contentType || 'audio/webm' },
        body: new Uint8Array(audio),
        signal: AbortSignal.timeout(this.config.sttTimeoutMs),
      });
    } catch {
      await this.fail(ctx, 'unreachable', lang, audio.length);
      throw badGateway('stt_failed');
    }
    if (!res.ok) {
      await this.fail(ctx, `http_${res.status}`, lang, audio.length);
      throw badGateway('stt_failed', { status: res.status });
    }
    const body: any = await res.json().catch(() => null);
    const text = String(body?.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TRANSCRIPT);
    const seconds = typeof body?.metadata?.duration === 'number' ? Math.round(body.metadata.duration * 10) / 10 : null;
    await this.audit.logStandalone(this.auth.actor(ctx), { action: 'smart_create.transcribed', entityType: 'smart_proposal', result: 'success', details: { language: lang, bytes: audio.length, seconds, characters: text.length } });
    if (!text) throw badRequest('speech_not_found');
    return { text, language: lang, seconds };
  }

  private async fail(ctx: AuthCtx, reason: string, language: string, bytes: number) {
    await this.audit.logStandalone(this.auth.actor(ctx), { action: 'smart_create.transcribe_failed', entityType: 'smart_proposal', result: 'failure', details: { reason, language, bytes } });
  }
}
