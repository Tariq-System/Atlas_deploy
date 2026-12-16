import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let editor: Client; // theeb.alqahtani: administrator, named as an editor
let architect: Client; // sara.almutairi: architect, not named
let contributor: Client;

beforeAll(async () => {
  h = await startHarness({ structureEditors: ['theeb.alqahtani'] });
  editor = await h.login('theeb.alqahtani');
  architect = await h.login('sara.almutairi');
  contributor = await h.login('huda.alghamdi');
});
afterAll(async () => {
  await h?.close();
});

describe('only the named editors add objects, relationships and departments', () => {
  it('shows the right rights to the interface', () => {
    expect(editor.user.permissions).toContain('repo.write');
    expect(editor.user.permissions).toContain('dept.manage');
    expect(architect.user.permissions).not.toContain('repo.write');
    expect(contributor.user.permissions).not.toContain('repo.write');
    expect(architect.user.permissions).toContain('changeset.review');
  });

  it('refuses the others on the server, not only in the interface', async () => {
    const body = { typeKey: 'application_component', name: 'X app', nameAr: 'تطبيق', attributes: {} };
    expect((await architect.post('/repository/objects', body)).status).toBe(403);
    expect((await contributor.post('/repository/objects', body)).status).toBe(403);
    expect((await architect.post('/departments', { nameAr: 'إدارة', nameEn: 'Dept', scope: 'a', directions: 'b', characteristics: 'c' })).status).toBe(403);
    expect((await editor.post('/repository/objects', body)).status).toBeLessThan(300);
  });
});
