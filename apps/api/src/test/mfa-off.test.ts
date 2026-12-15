import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Harness, startHarness } from './harness';

let h: Harness;
beforeAll(async () => {
  h = await startHarness({ mfaEnabled: false }); // the default of an installation: two-factor sign-in is not offered
});
afterAll(async () => {
  await h?.close();
});

describe('two-factor sign-in switched off (the default)', () => {
  it('does not offer enrolment and says so in the profile of the user', async () => {
    const c = await h.login('lina.alqasim');
    expect(c.user.mfaFeature).toBe(false);
    const r = await c.post('/auth/mfa/setup');
    expect(r.status).toBe(403);
    expect(r.body.code).toBe('mfa_disabled');
    expect((await c.post('/auth/mfa/enable', { code: '123456' })).status).toBe(403);
  });

  it('signs in with the password alone', async () => {
    const u = h.users.find((x) => x.username === 'sara.almutairi')!;
    const c = await h.login(u.username);
    expect(c.token).toBeTruthy();
    expect(c.user.mfaFeature).toBe(false);
  });
});
