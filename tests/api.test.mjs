// Runs against a started app:  npm start (or npm run dev), then npm test. Set BASE_URL for another port.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const run = Math.random().toString(36).slice(2, 8);

function client() {
  let cookie = '';
  return async (method, path, body, headers = {}) => {
    const form = body instanceof FormData;
    const res = await fetch(`${BASE}/api/${path}`, {
      method,
      headers: { cookie, ...(body && !form ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: form ? body : body && JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie()) cookie = c.split(';')[0];
    const type = res.headers.get('content-type') ?? '';
    return { status: res.status, body: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()), headers: res.headers };
  };
}

async function join(name) {
  const api = client();
  const account = { email: `${name}.${run}@matcha.test`, password: 'test-password', handle: `${name}.${run}`, display_name: 'ทดสอบ' };
  const r = await api('POST', 'auth/signup', account);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return { api, account, id: (await api('GET', 'me')).body.profile.id };
}

const review = (o = {}) => ({
  kind: 'cafe', name: `ป่าชา ${run}`, menu: 'ลาเต้', drink: 'latte', price: 120, link: 'https://example.com/ร้าน', umami: 4.5, strong: 4, aroma: 4, color: 5, value: 3.5,
  vibe: 4, sweet: 25, milk: 'นมโอ๊ต', grade: '', tags: ['ครีมมี่', 'อูมามิ'], body: 'ดี 100% 🍵', tier: 'A', ...o,
});
const post = (api, o, photo) => {
  const f = new FormData();
  f.set('review', JSON.stringify(review(o)));
  if (photo) f.set('photo', new Blob([photo]), 'photo.jpg');
  return api('POST', 'reviews', f);
};
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

const a = await join('ann');
const b = await join('bob');
const guest = client();

test('accounts', async () => {
  const again = { ...a.account };
  assert.equal((await guest('POST', 'auth/signup', { ...again, handle: `x.${run}` })).status, 409);
  assert.equal((await guest('POST', 'auth/signup', { ...again, email: `x.${run}@matcha.test` })).body.error, 'That username is taken.');
  assert.equal((await guest('POST', 'auth/signup', { ...again, email: `y.${run}@matcha.test`, handle: `y.${run}`, password: 'short' })).status, 400);
  const c = client();
  assert.equal((await c('POST', 'auth/login', { email: a.account.email, password: 'wrong-password' })).status, 401);
  assert.equal((await c('POST', 'auth/login', { email: a.account.email.toUpperCase(), password: a.account.password })).status, 200);
  assert.equal((await c('GET', 'me')).body.profile.id, a.id);
  assert.equal((await c('POST', 'auth/logout')).status, 200);
  assert.equal((await c('GET', 'me')).body, null);
});

test('repeated wrong passwords are blocked', async () => {
  const c = client();
  const tries = [];
  for (let i = 0; i < 11; i++) tries.push((await c('POST', 'auth/login', { email: `none.${run}@matcha.test`, password: 'x' })).status);
  assert.deepEqual([tries[0], tries[9], tries[10]], [401, 401, 429]);
});

test('email and password hash never leave the server', async () => {
  const p = (await guest('GET', `users?handle=${a.account.handle}`)).body;
  assert.deepEqual(Object.keys(p).sort(), ['bio', 'display_name', 'handle', 'hue', 'id']);
});

test('guests and other sites cannot write', async () => {
  const { id } = (await post(a.api)).body;
  assert.equal((await post(guest)).status, 401);
  assert.equal((await guest('PUT', `reviews/${id}/like`)).status, 401);
  assert.equal((await guest('PATCH', 'me', { display_name: 'x' })).status, 401);
  assert.equal((await a.api('DELETE', `reviews/${id}`, undefined, { 'sec-fetch-site': 'cross-site' })).status, 403);
});

test('a review round-trips, and only its author can change it', async () => {
  const { id } = (await post(a.api, {}, JPEG)).body;
  const r = (await guest('GET', `reviews/${id}`)).body;
  assert.equal(r.name, `ป่าชา ${run}`);
  assert.equal(r.body, 'ดี 100% 🍵');
  assert.deepEqual(r.tags, ['ครีมมี่', 'อูมามิ']);
  assert.equal(r.umami, 4.5);
  assert.equal(r.score, 4.2);
  assert.ok(Math.abs(Date.now() - new Date(r.created_at)) < 60_000);
  const photo = await guest('GET', `photos/${r.photo_id}`);
  assert.deepEqual([photo.headers.get('content-type'), photo.body], ['image/jpeg', JPEG]);

  assert.equal((await b.api('PATCH', `reviews/${id}`, { tier: 'D' })).status, 403);
  assert.equal((await b.api('DELETE', `reviews/${id}`)).status, 403);
  assert.equal((await a.api('PATCH', `reviews/${id}`, { tier: 'S' })).status, 200);
  assert.equal((await guest('GET', `reviews/${id}`)).body.tier, 'S');
  assert.equal((await a.api('DELETE', `reviews/${id}`)).status, 200);
  assert.equal((await guest('GET', `reviews/${id}`)).body, null);
  assert.equal((await guest('GET', `photos/${r.photo_id}`)).status, 404);
});

test('bad reviews are refused', async () => {
  for (const o of [{ umami: 6 }, { umami: '4' }, { name: ' ' }, { drink: 'toString' }, { link: 'javascript:alert(1)' }, { tags: ['a', 'b', 'c', 'd', 'e'] }, { tier: 'Z' }, { body: 'ก'.repeat(241) }])
    assert.equal((await post(a.api, o)).status, 400, JSON.stringify(o));
  assert.equal((await post(a.api, {}, Buffer.from('<svg>'))).status, 400);
});

test('likes, comments and follows', async () => {
  const { id } = (await post(a.api)).body;
  for (let i = 0; i < 2; i++) assert.equal((await b.api('PUT', `reviews/${id}/like`)).status, 200);
  assert.equal((await b.api('PUT', `reviews/${crypto.randomUUID()}/like`)).status, 404);
  assert.equal((await b.api('POST', `reviews/${id}/comments`, { body: 'น่าลอง' })).status, 200);
  const r = (await guest('GET', `reviews/${id}`)).body;
  assert.deepEqual([r.like_count, r.comment_count], [1, 1]);
  const [c] = (await guest('GET', `reviews/${id}/comments`)).body;
  assert.equal(c.profiles.handle, b.account.handle);
  assert.equal((await a.api('DELETE', `comments/${c.id}`)).status, 404);
  assert.equal((await b.api('DELETE', `comments/${c.id}`)).status, 200);

  assert.equal((await b.api('PUT', `users/${a.id}/follow`)).status, 200);
  assert.equal((await b.api('PUT', `users/${b.id}/follow`)).status, 400);
  assert.ok((await b.api('GET', 'reviews?filter=follow')).body.every((x) => x.user_id === a.id));
  assert.equal((await guest('GET', `users/${a.id}/stats`)).body.follower_count, 1);
  const me = (await b.api('GET', 'me')).body;
  assert.deepEqual([me.likes, me.following], [[id], [a.id]]);
  await b.api('DELETE', `users/${a.id}/follow`);
  assert.deepEqual((await b.api('GET', 'reviews?filter=follow')).body, []);
});

test('search, tags and sorting', async () => {
  await post(b.api, { name: `Zen_${run}`, tags: ['สดชื่น'], umami: 1, strong: 1, aroma: 1, color: 1, value: 1 });
  const names = async (q) => (await guest('GET', `reviews?${new URLSearchParams(q)}`)).body.map((r) => r.name);
  assert.deepEqual(await names({ q: `zen_${run}` }), [`Zen_${run}`]);
  assert.deepEqual(await names({ q: `zen%${run}` }), []);
  assert.deepEqual(await names({ q: run, tag: 'สดชื่น' }), [`Zen_${run}`]);
  assert.equal((await names({ q: run, sort: 'top' })).at(-1), `Zen_${run}`);
});

test('rankings join letter case but keep Thai tone marks apart', async () => {
  for (const name of [`Cafe ${run}`, `CAFE ${run}`, `ป้า ${run}`, `ปา ${run}`]) await post(a.api, { name, kind: 'powder', drink: 'powder', umami: 5, strong: 5, aroma: 5, color: 5, value: 5 });
  const rows = (await guest('GET', 'rankings?kind=powder')).body.filter((r) => r.name.endsWith(run));
  assert.deepEqual(rows.map((r) => r.review_count).sort(), [1, 1, 2]);
  assert.equal(rows[0].score, 5);
  assert.equal(rows[0].drink, 'powder');
  assert.ok(rows[0].link.startsWith('https://example.com/'));
});

test('top lists keep only your own reviews', async () => {
  const mine = (await post(a.api)).body.id;
  const other = (await post(b.api)).body.id;
  assert.equal((await a.api('PUT', 'me/top/3', { review_ids: [mine, other, null] })).status, 200);
  assert.deepEqual((await guest('GET', `users/${a.id}/top/3`)).body, [mine, null, null]);
  assert.equal((await a.api('PUT', 'me/top/3', { review_ids: [mine, null, null, null] })).status, 400);
});

test('handles can be changed but not taken', async () => {
  const p = { display_name: 'ทดสอบ', bio: '' };
  assert.equal((await a.api('PATCH', 'me', { ...p, handle: b.account.handle })).status, 409);
  assert.equal((await a.api('PATCH', 'me', { ...p, handle: 'no spaces' })).status, 400);
  assert.equal((await a.api('PATCH', 'me', { ...p, handle: `New.${run}` })).status, 200);
  assert.equal((await a.api('GET', 'me')).body.profile.handle, `new.${run}`);
});

test('a social sign-in nobody started here is refused', async () => {
  for (const path of ['line/callback?code=x&state=y', 'google/callback?code=x', 'nope/callback?code=x&state=', 'nope']) {
    const res = await fetch(`${BASE}/api/oauth/${path}`, { redirect: 'manual' });
    assert.match(res.headers.get('location') ?? '', /\/login\?error=/, path);
    if (path.includes('state=y')) assert.match(res.headers.get('location'), /error=(lost|failed)$/);
    assert.ok(!res.headers.getSetCookie().some((c) => c.startsWith('matcha_session')), path);
  }
});

test('a LIFF token LINE did not issue for this site is refused', async () => {
  const api = client();
  // 404 while LIFF is not set up, 400 or 401 once it is.
  for (const body of [{}, { access_token: 'made-up' }]) {
    const r = await api('POST', 'auth/liff', body);
    assert.ok([400, 401, 404].includes(r.status), String(r.status));
    assert.deepEqual(r.headers.getSetCookie(), []);
  }
  assert.equal((await api('GET', 'me')).body, null);
});

test('typed tags are tidied and reuse the spelling already on the site', async () => {
  const tag = `Cold Whisk ${run}`;
  const tagsOf = async (tags) => {
    const { body } = await post(a.api, { tags });
    return (await guest('GET', `reviews/${body.id}`)).body.tags;
  };
  assert.deepEqual(await tagsOf([` # ${tag} `]), [tag]);
  assert.deepEqual(await tagsOf([`coldwhisk${run}`, tag.toUpperCase(), 'อูมามิ']), [tag, 'อูมามิ']);
  assert.equal((await guest('GET', 'tags')).body.filter((t) => t.includes(run)).length, 1);
  assert.equal((await post(a.api, { tags: ['#'] })).status, 400);
  assert.equal((await post(a.api, { tags: ['x'.repeat(31)] })).status, 400);
});

test('an invite link credits the friend who sent it', async () => {
  const link = await fetch(`${BASE}/i/${b.account.handle.toUpperCase()}`, { redirect: 'manual' });
  assert.equal(new URL(link.headers.get('location'), BASE).pathname, '/');
  const invite = link.headers.getSetCookie().find((c) => c.startsWith('invite='))?.split(';')[0];
  assert.equal(invite, `invite=${b.account.handle}`);

  const account = { email: `cat.${run}@matcha.test`, password: 'test-password', handle: `cat.${run}`, display_name: 'Cat' };
  const res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: invite }, body: JSON.stringify(account) });
  assert.equal(res.status, 200);
  const set = res.headers.getSetCookie();
  assert.ok(set.some((c) => c.startsWith('invite=;')), 'the invite is used up');
  const session = set.find((c) => !c.startsWith('invite='))?.split(';')[0];
  const me = await (await fetch(`${BASE}/api/me`, { headers: { cookie: session } })).json();

  const stats = async (id) => (await guest('GET', `users/${id}/stats`)).body;
  assert.equal((await stats(b.id)).invite_count, 1);
  assert.equal((await stats(me.profile.id)).invited, true);
  assert.equal((await stats(a.id)).invited, false);

  // Someone who already has an account gains nothing from opening a link.
  await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie: invite }, body: JSON.stringify(a.account) });
  assert.equal((await stats(a.id)).invited, false);
});

test('a place page gathers every review of that name and kind', async () => {
  const name = `Place ${run}`;
  const made = [
    await post(b.api, { name, umami: 5, strong: 5, aroma: 5, color: 5, value: 5, price: 100, menu: 'Iced latte', tags: ['ครีมมี่'] }),
    await post(b.api, { name: ` place ${run.toUpperCase()} `, umami: 3, strong: 3, aroma: 3, color: 3, value: 3, vibe: null, price: 200, menu: 'iced latte', tags: ['ครีมมี่'] }),
    await post(b.api, { name, kind: 'powder', drink: 'powder' }),
  ].map((r) => r.body.id);
  try {

    const place = (kind, n) => guest('GET', `places/${kind}/${encodeURIComponent(n)}`);
    const { status, body: p } = await place('cafe', name.toLowerCase());
    assert.equal(status, 200);
    assert.equal(p.review_count, 2);
    assert.equal(p.score, 4);
    assert.equal(p.price, 150);
    assert.equal(p.scores.vibe, 4);
    assert.deepEqual(p.menus.map((m) => m.n), [2]);
    assert.deepEqual(p.tags, [{ tag: 'ครีมมี่', n: 2 }]);
    assert.equal((await place('powder', name)).body.review_count, 1);
    assert.equal((await place('cafe', `Nowhere ${run}`)).status, 404);
    assert.equal((await place('tea', name)).status, 404);
    assert.equal((await fetch(`${BASE}/place/cafe/${encodeURIComponent(name)}`)).status, 200);
    assert.equal((await fetch(`${BASE}/place/cafe/${encodeURIComponent(`100% ${run}`)}`)).status, 404);
  } finally {
    for (const id of made) await b.api('DELETE', `reviews/${id}`);
  }
});
