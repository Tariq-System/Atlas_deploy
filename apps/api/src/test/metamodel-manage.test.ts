import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLE_PERMISSIONS } from '@bunyan/metamodel';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client; // administrator, named as an editor
let architect: Client; // architect, not named as an editor
let contributor: Client;
let viewer: Client;

beforeAll(async () => {
  h = await startHarness({ structureEditors: ['theeb.alqahtani'] });
  admin = await h.login('theeb.alqahtani');
  architect = await h.login('sara.almutairi');
  contributor = await h.login('huda.alghamdi');
  viewer = await h.login('lina.alqasim');
});
afterAll(async () => {
  await h?.close();
});

describe('the enterprise architecture office has full rights on the metamodel', () => {
  it('gives metamodel.manage and repo.write to every administrator and architect, named as editors or not', () => {
    for (const role of ['administrator', 'architect'] as const) {
      expect(ROLE_PERMISSIONS[role]).toContain('metamodel.manage');
      expect(ROLE_PERMISSIONS[role]).toContain('repo.write');
    }
    for (const c of [admin, architect]) {
      expect(c.user.permissions).toContain('metamodel.manage');
      expect(c.user.permissions).toContain('repo.write');
    }
    expect(contributor.user.permissions).not.toContain('metamodel.manage');
    expect(viewer.user.permissions).not.toContain('metamodel.manage');
  });

  it('refuses the others on the server', async () => {
    expect((await contributor.put('/metamodel/object-types/goal', { nameEn: 'X', nameAr: 'س' })).status).toBe(403);
    expect((await viewer.del('/metamodel/object-types/goal')).status).toBe(403);
  });
});

describe('add, edit and delete in the metamodel', () => {
  const key = `probe_${Math.random().toString(36).slice(2, 7)}`;

  it('adds, renames and moves a custom object type, then deletes it', async () => {
    expect((await architect.post('/metamodel/object-types', { key, nameEn: 'Probe', nameAr: 'اختبار', layer: 'business' })).status).toBe(201);
    expect((await architect.put(`/metamodel/object-types/${key}`, { nameEn: 'Probe two', nameAr: 'اختبار ٢', layer: 'application' })).status).toBe(200);
    const row = (await viewer.get('/metamodel/object-types')).body.find((t: any) => t.key === key);
    expect(row).toMatchObject({ nameEn: 'Probe two', layer: 'application' });
    expect((await architect.put(`/metamodel/object-types/${key}`, { nameEn: '', nameAr: 'س' })).body.code).toBe('missing_names');
  });

  it('adds, edits and removes an attribute, and keeps one that elements hold or that is standard', async () => {
    expect((await architect.post(`/metamodel/object-types/${key}/attributes`, { key: 'note', en: 'Note', ar: 'ملاحظة', type: 'text' })).status).toBe(201);
    expect((await architect.put(`/metamodel/object-types/${key}/attributes/note`, { en: 'Remark', ar: 'تعليق', type: 'longtext' })).status).toBe(200);
    const attrs = (await viewer.get('/metamodel/object-types')).body.find((t: any) => t.key === key).attributes;
    expect(attrs.find((a: any) => a.key === 'note')).toMatchObject({ en: 'Remark', type: 'longtext' });
    expect((await architect.put(`/metamodel/object-types/${key}/attributes/missing`, { en: 'a', ar: 'ب' })).status).toBe(404);
    // a standard attribute is never removed
    expect((await architect.del('/metamodel/object-types/application_component/attributes/lifecycle')).body.code).toBe('attribute_is_standard');
    expect((await architect.del(`/metamodel/object-types/${key}/attributes/note`)).status).toBe(200);
  });

  it('refuses to delete a standard type, or a type that elements use, and deletes an unused custom one', async () => {
    expect((await architect.del('/metamodel/object-types/goal')).body.code).toBe('standard_type_locked');
    const made = await admin.post('/repository/objects', { typeKey: key, name: `Probe element ${key}`, description: 'An element of the probe type.' });
    expect([201, 202]).toContain(made.status);
    if (made.status === 201) expect((await architect.del(`/metamodel/object-types/${key}`)).body.code).toBe('type_in_use');
    if (made.status === 201) expect((await admin.del(`/repository/objects/${made.body.id}`)).status).toBeLessThan(300);
    if (made.status === 201) expect((await architect.del(`/metamodel/object-types/${key}`)).status).toBe(200);
  });

  it('edits and deletes a custom relationship type, but never a standard one', async () => {
    const created = await architect.post('/metamodel/relationship-types', { relation: 'association', source: 'goal', target: 'node' });
    expect(created.status).toBe(201);
    expect((await architect.put(`/metamodel/relationship-types/${created.body.key}`, { nameEn: 'Goal to node', nameAr: 'هدف إلى عقدة' })).status).toBe(200);
    expect((await architect.del(`/metamodel/relationship-types/${created.body.key}`)).status).toBe(200);
    expect((await architect.del('/metamodel/relationship-types/realization:business_process:business_service')).body.code).toBe('standard_relationship_type_locked');
  });

  it('adds, edits and deletes a custom viewpoint and a custom definition component; the standard ones stay', async () => {
    const vk = `vp_${key}`;
    expect((await architect.post('/metamodel/viewpoints', { key: vk, nameEn: 'Probe view', nameAr: 'منظور اختبار', domain: 'application', types: ['application_component', 'node'] })).status).toBe(201);
    expect((await architect.put(`/metamodel/viewpoints/${vk}`, { nameEn: 'Probe view 2', nameAr: 'منظور اختبار ٢', types: ['application_component'] })).status).toBe(200);
    const vp = (await viewer.get('/metamodel/viewpoints')).body.find((v: any) => v.key === vk);
    expect(vp).toMatchObject({ nameEn: 'Probe view 2', origin: 'custom' });
    expect((await architect.post('/metamodel/viewpoints', { key: `${vk}_x`, nameEn: 'x', nameAr: 'س', domain: 'application', types: ['no_such_type'] })).body.code).toBe('unknown_type');
    expect((await architect.del(`/metamodel/viewpoints/${vk}`)).status).toBe(200);
    expect((await architect.del('/metamodel/viewpoints/organization')).body.code).toBe('standard_viewpoint_locked');

    const ck = `cmp_${key}`;
    expect((await architect.post('/metamodel/definition-model', { key: ck, nameEn: 'Probe component', nameAr: 'مكوّن اختبار', domain: 'application', types: ['node'] })).status).toBe(201);
    expect((await architect.put(`/metamodel/definition-model/${ck}`, { nameEn: 'Probe component 2', nameAr: 'مكوّن اختبار ٢', types: ['node', 'device'] })).status).toBe(200);
    expect((await architect.del(`/metamodel/definition-model/${ck}`)).status).toBe(200);
    expect((await architect.del('/metamodel/definition-model/goal')).body.code).toBe('standard_component_locked');
  });
});

describe('the repository list filters by department and by linked system', () => {
  it('lists the departments that own elements and filters the elements by one of them', async () => {
    const units = (await viewer.get('/repository/units')).body;
    expect(Array.isArray(units)).toBe(true);
    if (!units.length) return;
    const u = units[0];
    const list = (await viewer.get(`/repository/objects?unit=${u.id}&limit=500`)).body;
    expect(list.total).toBe(u.n);
    expect(list.rows.every((o: any) => o.ownerUnitId === u.id)).toBe(true);
    expect((await viewer.get('/repository/objects?unit=-&limit=1')).status).toBe(200);
  });

  it('shows the elements connected to a system, in either direction', async () => {
    const apps = (await viewer.get('/repository/objects?type=application_component&limit=500')).body.rows;
    for (const a of apps) {
      const detail = (await viewer.get(`/repository/objects/${a.id}`)).body;
      const linked = new Set([...(detail.outgoing ?? []), ...(detail.incoming ?? [])].map((r: any) => r.otherId));
      if (!linked.size) continue;
      const list = (await viewer.get(`/repository/objects?linkedTo=${a.id}&limit=500`)).body;
      expect(new Set(list.rows.map((o: any) => o.id))).toEqual(linked);
      return;
    }
  });
});
