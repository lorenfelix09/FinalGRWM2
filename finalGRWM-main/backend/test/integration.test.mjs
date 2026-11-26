import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import EmbeddedPostgres from 'embedded-postgres';

test('GRWM · sessão, isolamento, CRUD, viagem, integrações e persistência', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'grwm-test-'));
  const port = Number(process.env.GRWM_TEST_DB_PORT || 55437);
  const db = new EmbeddedPostgres({ databaseDir: join(directory, 'db'), port, user: 'grwm',
    password: 'grwm_test', onLog() {}, onError() {} });
  let server, prisma;
  const originalFetch = globalThis.fetch;
  try {
    await db.initialise();
    await db.start();
    await db.createDatabase('grwm');
    process.env.DATABASE_URL = 'postgresql://grwm:grwm_test@localhost:' + port + '/grwm';
    process.env.NODE_ENV = 'test';
    delete process.env.SMTP_URL;
    delete process.env.OPENAI_API_KEY;
    execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], { stdio: 'pipe' });
    const { default: app } = (await import('../dist/app.js')).default;
    ({ prisma } = (await import('../dist/lib/prisma.js')).default);
    server = app.listen(0);
    await once(server, 'listening');
    const call = async (url, status, method = 'GET', body, token) => {
      const response = await originalFetch('http://localhost:' + server.address().port + url, {
        method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const result = await response.json();
      assert.equal(response.status, status, method + ' ' + url + ' ' + JSON.stringify(result));
      return result;
    };
    const register = (email, name) => call('/auth/register', 201, 'POST', { name, email, password: 'passantiga' });
    const a = (await register('a@example.org', 'Ana')).token;
    const b = (await register('b@example.org', 'Bia')).token;
    const api = (url, status, method, body, token = a) => call('/api' + url, status, method, body, token);
    const add = (kind, body, token = a) => api('/entries/' + kind, 201, 'POST', body, token);
    await call('/health', 200);
    await call('/api/profile', 401);
    assert.equal((await api('/profile', 200)).profile.name, 'Ana');
    const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==';
    await api('/profile', 200, 'PUT', { name: 'Ana M.', email: 'a@example.org', styles: 'Casual', colors: 'vermelho', photo: image });
    const top = await add('clothing', { name: 'Camisa', category: 'Blusas', color: 'vermelho', image });
    const bottom = await add('clothing', { name: 'Saia', category: 'Saias' });
    const foreign = await add('clothing', { name: 'Deles', category: 'Casacos' }, b);
    assert.equal((await api('/entries/clothing', 200)).length, 2);
    await api('/entries/clothing/' + foreign.id, 404, 'DELETE');
    await api('/entries/look', 400, 'POST', { name: 'Inválido', pieces: [top.id, foreign.id] });
    const look = await add('look', { name: 'Passeio', favorite: true, pieces: [top.id, bottom.id] });
    assert.equal(look.data.favorite, true);
    await api('/entries/look/' + look.id, 400, 'PUT', { name: 'Inválido', pieces: [foreign.id] });
    assert.deepEqual((await api('/entries/look', 200))[0].data.pieces, [top.id, bottom.id]);
    await api('/entries/clothing/' + top.id, 400, 'DELETE');
    const trip = await add('trip', { name: 'Férias', destination: 'Fortaleza, BR', start: '2026-11-27', end: '2026-11-29' });
    const tripLook = await add('look', { name: 'Praia', pieces: [top.id], trip: trip.id, date: '2026-11-28' });
    await api('/entries/look', 400, 'POST', { name: 'Data inválida', pieces: [top.id], trip: trip.id, date: '2026-11-30' });
    const packing = await add('packing', { name: 'Camisa', category: 'Blusas', trip: trip.id, clothing: top.id });
    await api('/entries/packing', 400, 'POST', packing.data);
    assert.equal((await api('/entries/packing/' + packing.id, 200, 'PUT', { ...packing.data, packed: true })).data.packed, true);
    const activity = await add('activity', { name: 'Passeio', category: 'Praia', trip: trip.id, look: tripLook.id, date: '2026-11-28', time: '10:30' });
    await api('/entries/activity', 400, 'POST', activity.data);
    await add('event', { name: 'Festa', category: 'Festa', date: '2026-11-28', look: look.id, worn: true });
    for (const kind of ['wishlist', 'inspiration']) {
      const row = await add(kind, { name: 'Referência', category: 'Festa', image });
      assert.equal((await api('/entries/' + kind, 200))[0].data.image, image);
      await api('/entries/' + kind + '/' + row.id, 200, 'DELETE');
    }
    globalThis.fetch = async url => {
      if (url.includes('/v1/search')) return Response.json({ results: [{ name: 'Fortaleza', country_code: 'BR', latitude: -3.7, longitude: -38.5 }] });
      if (url.includes('/v1/forecast')) return Response.json({ daily: {
        time: ['2026-11-28'], temperature_2m_min: [25], temperature_2m_max: [30], weather_code: [0],
      } });
      if (url.includes('/chat/completions')) return Response.json({ choices: [{ message: { content: JSON.stringify({
        name: 'Camisa', category: 'Blusas', color: 'Vermelho', type: 'Camisa', style: 'Casual',
        temperature: 'Quente', description: 'Peça leve',
      }) } }] });
      throw Error('Destino inesperado em teste');
    };
    assert.equal((await api('/weather?city=Fortaleza%2C%20BR', 200)).days[0].max, 30);
    const answer = await api('/assistant', 200, 'POST', { question: 'Sugira looks de passeio', trip: trip.id });
    assert.equal(answer.data.suggestions.length, 3);
    assert.ok(answer.data.suggestions.every(value => !value.pieces.includes(foreign.id)));
    assert.equal((await api('/entries/chat', 200, 'GET', undefined, b)).length, 0);
    await api('/assistant', 400, 'POST', { question: 'Sugira looks', trip: trip.id }, b);
    process.env.OPENAI_API_KEY = 'test-value';
    assert.equal((await api('/vision', 200, 'POST', { image })).category, 'Blusas');
    delete process.env.OPENAI_API_KEY;
    await prisma.$disconnect();
    assert.equal((await api('/entries/clothing', 200)).find(row => row.id === top.id).data.image, image);
    await api('/entries/trip/' + trip.id, 200, 'DELETE');
    assert.equal((await api('/entries/activity', 200)).length, 0);
    assert.equal((await api('/entries/packing', 200)).length, 0);
    const { code } = await call('/auth/forgot', 200, 'POST', { email: 'a@example.org' });
    await call('/auth/reset', 200, 'POST', { code, password: 'passnova' });
    await call('/auth/reset', 400, 'POST', { code, password: 'passnova' });
    await api('/profile', 401);
    const fresh = (await call('/auth/login', 200, 'POST', { email: 'a@example.org', password: 'passnova' })).token;
    await api('/password', 200, 'POST', { current: 'passnova', next: 'passfinal' }, fresh);
    await api('/logout', 200, 'POST', undefined, fresh);
    await api('/profile', 401, 'GET', undefined, fresh);
    const final = (await call('/auth/login', 200, 'POST', { email: 'a@example.org', password: 'passfinal' })).token;
    await api('/account', 200, 'DELETE', { password: 'passfinal' }, final);
    await api('/profile', 401, 'GET', undefined, final);
    assert.equal((await api('/entries/clothing', 200, 'GET', undefined, b))[0].id, foreign.id);
  } finally {
    globalThis.fetch = originalFetch;
    if (server) await new Promise(resolve => server.close(resolve));
    if (prisma) await prisma.$disconnect();
    await db.stop().catch(() => {});
    await rm(directory, { recursive: true, force: true });
  }
});
