/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS is required by this isolated Node/VM test harness. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');

test('browser SDK transports auth and dashboard requests through the current website', async () => {
  const env = { NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'public-test-key' };
  const requests = [];
  const stubs = { '@supabase/ssr': { createBrowserClient: (url, key, options) => ({ url, key, options }) } };
  const client = load('lib/supabase/client.ts', stubs, {
    process: { env }, window: { location: { origin: 'https://sinari.vistiqinvitation.com' } },
    fetch: async (input, init) => { requests.push({ input, init }); return new Response('{}'); },
  }).createClient();
  assert.equal(client.url, env.NEXT_PUBLIC_SUPABASE_URL); // Preserve existing cookie/storage identity.
  const transport = client.options.global.fetch;
  const options = { method: 'POST', headers: { Authorization: 'Bearer user-test-token' }, body: '{"password":"test-only"}' };
  await transport('https://project.supabase.co/auth/v1/token?grant_type=password', options);
  assert.equal(String(requests[0].input), 'https://sinari.vistiqinvitation.com/api/backend/auth/v1/token?grant_type=password');
  assert.equal(requests[0].init, options);
  const input = new Request('https://project.supabase.co/rest/v1/profiles?select=role', { headers: { Authorization: 'Bearer user-test-token' } });
  await transport(input);
  assert.equal(requests[1].input.url, 'https://sinari.vistiqinvitation.com/api/backend/rest/v1/profiles?select=role');
  assert.equal(requests[1].input.headers.get('authorization'), 'Bearer user-test-token');
  await transport('https://unrelated.example/auth/v1/user');
  assert.equal(requests[2].input, 'https://unrelated.example/auth/v1/user');
});

test('backend transport preserves user authorization, errors and RLS without exposing server authority or caching sessions', async () => {
  const calls = [];
  let upstream = new Response('{"access_token":"test-session"}', { headers: { 'Content-Type': 'application/json', 'Set-Cookie': 'upstream-cookie=do-not-forward', 'Access-Control-Allow-Origin': '*' } });
  const route = load('app/api/backend/[...path]/route.ts', {}, {
    process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://project.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'public-key', SUPABASE_SERVICE_ROLE_KEY: 'never-forward-this' } },
    fetch: async (url, options) => { calls.push({ url, options }); if (upstream instanceof Error) throw upstream; return upstream; },
  });
  function request(path, { origin = 'https://www.vistiqinvitation.com', method = 'POST', cookie = 'website-session=private' } = {}) {
    const headers = { Host: 'www.vistiqinvitation.com', Authorization: 'Bearer caller-token', apikey: 'untrusted-key', Cookie: cookie, 'Content-Type': 'application/json' };
    if (origin) headers.Origin = origin;
    return new Request(`https://www.vistiqinvitation.com/api/backend/${path}?grant_type=password`, { method, headers, ...(['GET', 'HEAD'].includes(method) ? {} : { body: '{"password":"test-only"}' }) });
  }
  const context = path => ({ params: Promise.resolve({ path: path.split('/') }) });
  const response = await route.POST(request('auth/v1/token'), context('auth/v1/token'));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).access_token, 'test-session');
  assert.equal(String(calls[0].url), 'https://project.supabase.co/auth/v1/token?grant_type=password');
  assert.equal(calls[0].options.headers.get('authorization'), 'Bearer caller-token');
  assert.equal(calls[0].options.headers.get('apikey'), 'public-key');
  assert.equal(calls[0].options.headers.get('cookie'), null);
  assert.doesNotMatch(JSON.stringify([...calls[0].options.headers]), /never-forward-this|website-session|untrusted-key/);
  assert.equal(calls[0].options.cache, 'no-store');
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.equal(response.headers.get('set-cookie'), null);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  for (const [status, payload, retry] of [[400, { code: 'invalid_credentials' }, null], [429, { code: 'over_request_rate_limit' }, '30'], [401, { message: 'RLS denied' }, null]]) {
    upstream = Response.json(payload, { status, headers: retry ? { 'Retry-After': retry } : {} });
    const result = await route.GET(request('rest/v1/profiles', { method: 'GET', origin: null }), context('rest/v1/profiles'));
    assert.equal(result.status, status);
    assert.deepEqual(await result.json(), payload);
    assert.equal(result.headers.get('retry-after'), retry);
  }
  const previous = calls.length;
  for (const path of ['auth/v1/admin/users', 'storage/v1/object', 'rest/v1/..', 'auth/v1/token%2f..']) {
    assert.equal((await route.POST(request(path), context(path))).status, 404);
  }
  assert.equal((await route.POST(request('auth/v1/token', { origin: 'https://attacker.example' }), context('auth/v1/token'))).status, 403);
  assert.equal((await route.POST(request('auth/v1/token', { origin: null }), context('auth/v1/token'))).status, 403);
  assert.equal(calls.length, previous);
  upstream = Error('private upstream diagnostic');
  const unavailable = await route.POST(request('auth/v1/token'), context('auth/v1/token'));
  assert.equal(unavailable.status, 503);
  assert.doesNotMatch(await unavailable.text(), /private upstream|never-forward-this/);
});

test('login submits current autofilled controls instead of stale React state', async () => {
  const calls = [], alerts = [], destinations = [];
  function render(error = null) {
    let cursor = 0;
    // Chrome has replaced both controls without invoking React onChange.
    const stale = ['previous@example.test', 'previous-password', false, false, true];
    const element = (type, props) => ({ type, props });
    const Page = load('app/login/page.tsx', {
      react: { useState: () => [stale[cursor++], () => {}], useEffect() {} },
      'react/jsx-runtime': { jsx: element, jsxs: element },
      'next/navigation': { useRouter: () => ({ push: url => destinations.push(url), refresh() {} }) },
      '@/styles/dashboard.module.css': {},
      '@/lib/loginDevice': { rememberedEmail: () => '', rememberEmail() {}, saveLogin: async () => {}, savedLogin: async () => { throw Error('Do not replace a supplied password with saved credentials'); } },
      '@/lib/supabase/client': { createClient: () => ({
        auth: { signInWithPassword: async credentials => { calls.push(credentials); return { data: { user: error ? null : { id: 'owner' } }, error }; } },
        from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { role: 'owner' } }) }) }) }),
      }) },
    }, {
      alert: message => alerts.push(message),
      FormData: class { constructor(form) { this.fields = form.fields; } get(key) { return this.fields[key] ?? null; } },
    }).default;
    const tree = Page();
    return tree.props.children.props.children.find(child => child?.type === 'form');
  }
  const event = { preventDefault() {}, currentTarget: { fields: { username: '  current@example.test  ', password: ' secret-23 ' } } };
  await render().props.onSubmit(event);
  assert.equal(calls[0].email, 'current@example.test');
  assert.equal(calls[0].password, ' secret-23 '); // Password whitespace is significant.
  assert.deepEqual(destinations, ['/admin']);
  assert.equal(alerts.length, 0);
  for (const [error, expected] of [
    [{ code: 'invalid_credentials', status: 400 }, /current@example.test/],
    [{ status: 429 }, /Terlalu banyak/],
    [{ status: 503 }, /Layanan login/],
    [{ code: 'email_not_confirmed', status: 400 }, /belum dikonfirmasi/],
  ]) {
    await render(error).props.onSubmit(event);
    assert.match(alerts.at(-1), expected);
    assert.doesNotMatch(alerts.at(-1), /secret-23|previous-password/);
  }
  assert.deepEqual(destinations, ['/admin']);
});

test('free subdomains activate on existing Cloudflare routing without a provider call', async () => {
  const reseller = { id: 'sinari-account', package: 'reseller', status: 'active', brand_active: false, free_subdomain: null };
  function harness({ profile = { id: 'sinari-user', role: 'reseller' }, account = reseller, taken = false, lookupError = null, updateError = null } = {}) {
    const writes = [];
    const db = { from() {
      let availability = false, patch = null;
      const query = {
        select: () => query,
        update(value) { patch = value; return query; },
        eq(key, value) { if (patch) writes.push({ key, value, patch }); return query; },
        ilike() { availability = true; return query; },
        neq: () => query,
        maybeSingle: async () => availability ? { data: taken ? { id: 'another-account' } : null, error: lookupError } : { data: account, error: null },
        then(resolve, reject) { return Promise.resolve({ error: updateError }).then(resolve, reject); },
      };
      return query;
    } };
    const route = load('app/api/reseller/subdomain/route.ts', {
      '@/lib/supabase/dal': { getSessionProfile: async () => profile },
      '@supabase/supabase-js': { createClient: () => db },
    }, {
      process: { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://example.test', SUPABASE_SERVICE_ROLE_KEY: 'test-only' } },
      fetch: () => { throw Error('Subdomain activation must not call an external provider'); },
    });
    return { route, writes };
  }
  const request = (action = 'activate', subdomain = 'sinari') => new Request('https://www.vistiqinvitation.com/api/reseller/subdomain', {
    method: 'POST', body: JSON.stringify({ action, subdomain }), headers: { 'Content-Type': 'application/json' },
  });
  const h = harness();
  assert.equal((await h.route.POST(request('check'))).status, 200);
  assert.equal(h.writes.length, 0);
  const result = await h.route.POST(request());
  assert.equal(result.status, 200);
  assert.equal((await result.json()).hostname, 'sinari.vistiqinvitation.com');
  assert.deepEqual(h.writes.map(write => ({ key: write.key, value: write.value, subdomain: write.patch.free_subdomain })), [{ key: 'id', value: 'sinari-account', subdomain: 'sinari' }]);
  for (const [options, action, subdomain, status] of [
    [{ profile: null }, 'activate', 'sinari', 403],
    [{ account: { ...reseller, status: 'inactive' } }, 'activate', 'sinari', 403],
    [{ taken: true }, 'activate', 'sinari', 409],
    [{ lookupError: Error('database unavailable') }, 'activate', 'sinari', 400],
    [{}, 'activate', 'media', 400],
    [{}, 'unexpected-action', 'sinari', 400],
  ]) {
    const blocked = harness(options);
    assert.equal((await blocked.route.POST(request(action, subdomain))).status, status);
    assert.equal(blocked.writes.length, 0);
  }
  const race = harness({ updateError: { code: '23505' } });
  assert.equal((await race.route.POST(request())).status, 409);
  const removed = harness();
  assert.equal((await removed.route.DELETE()).status, 200);
  assert.equal(removed.writes[0].patch.free_subdomain, null);
  assert.equal(removed.writes[0].value, reseller.id);
});

test('generated account passwords have six easy-to-type lowercase letters and digits', () => {
  const { generateAccountPassword } = load('lib/accountPassword.ts');
  const passwords = Array.from({ length: 1000 }, () => generateAccountPassword());
  for (const password of passwords) {
    assert.equal(password.length, 6);
    assert.match(password, /^[a-hjkmnp-z2-9]{6}$/);
    assert.match(password, /[a-z]/);
    assert.match(password, /[2-9]/);
  }
  assert.ok(new Set(passwords).size > 990);
});

test('dashboard password changes accept six characters and reject shorter passwords', async () => {
  for (const password of ['ab23cd', 'ab23c']) {
    let updated = null;
    let cursor = 0;
    const initial = [password, password, false];
    const element = (type, props) => ({ type, props });
    const Card = load('components/dashboard/ChangePasswordCard.tsx', {
      react: { useState: () => [initial[cursor++], () => {}] },
      'react/jsx-runtime': { jsx: element, jsxs: element },
      '@/lib/supabase/client': { createClient: () => ({ auth: { updateUser: async data => { updated = data.password; return { error: null }; } } }) },
      '@/styles/dashboard.module.css': {},
    }, { alert: () => {} }).default;
    const tree = Card();
    const form = tree.props.children.find(child => child?.type === 'form');
    await form.props.onSubmit({ preventDefault() {} });
    assert.equal(updated, password.length === 6 ? password : null);
  }
});

test('every registered demo route uses music from its current invitation category', async () => {
  const { MUSIC_LIBRARY } = load('lib/musicLibrary.ts');
  const registrySource = ts.createSourceFile('theme.ts', fs.readFileSync(path.join(__dirname, '../lib/theme.ts'), 'utf8'), ts.ScriptTarget.Latest, true);
  const registries = {};
  function collect(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text.endsWith('Registry') && node.initializer && ts.isObjectLiteralExpression(node.initializer)) {
      registries[node.name.text] = Object.fromEntries(node.initializer.properties.map(property => [property.name.text, () => null]));
    }
    ts.forEachChild(node, collect);
  }
  collect(registrySource);
  const element = (type, props) => ({ type, props });
  for (const [category, route, registry] of [
    ['wedding', 'demo', 'themeRegistry'],
    ['aqiqah', 'demo-akikah', 'aqiqahThemeRegistry'],
    ['khitan', 'demo-khitan', 'khitanThemeRegistry'],
    ['birthday', 'demo-ulang-tahun', 'birthdayThemeRegistry'],
  ]) {
    const themes = Object.keys(registries[registry]);
    assert.ok(themes.length > 0);
    const Page = load(`app/${route}/[theme]/page.tsx`, {
      '@/lib/theme': registries,
      '@/lib/demoBrand': { getDemoBrand: async () => null },
      '@/components/WhiteLabelFrame': () => null,
      '@/components/WeddingThemeSafeArea': () => null,
      'next/navigation': { notFound: () => { throw Error('Unexpected missing theme'); } },
      'react/jsx-runtime': { jsx: element, jsxs: element },
    }).default;
    for (const theme of themes) {
      const tree = await Page({ params: Promise.resolve({ theme }), searchParams: Promise.resolve({}) });
      const invitation = tree.props.children.props.children.props.invitation;
      const track = MUSIC_LIBRARY.find(track => track.url === invitation.musicUrl);
      assert.equal(track?.category, category, `${route}/${theme}: ${invitation.musicUrl}`);
    }
  }
});

test('themed birthday demo songs match their subject and remain stable', () => {
  const { getDemoMusicUrl } = load('lib/demoMusic.ts');
  assert.match(getDemoMusicUrl('birthday', 'dino-adventure-party'), /petualangan-dino-kecil/);
  assert.match(getDemoMusicUrl('birthday', 'little-astronaut-party'), /terbang-ke-bintang/);
  assert.equal(getDemoMusicUrl('khitan', 'khitan-ksatria'), getDemoMusicUrl('khitan', 'khitan-ksatria'));
  assert.match(getDemoMusicUrl('aqiqah', 'future-theme'), /\/aqiqah\//);
});

test('music catalog has playable assets for all four invitation categories', () => {
  const { MUSIC_LIBRARY, MUSIC_CATEGORIES, musicCategoryForInvitation } = load('lib/musicLibrary.ts');
  const expected = { wedding: 23, khitan: 5, aqiqah: 15, birthday: 8 };
  assert.equal(new Set(MUSIC_LIBRARY.map(track => track.url)).size, 51);
  assert.equal(new Set(MUSIC_LIBRARY.map(track => track.id)).size, 51);
  for (const category of MUSIC_CATEGORIES) {
    assert.equal(musicCategoryForInvitation(category.value), category.value);
    assert.equal(MUSIC_LIBRARY.filter(track => track.category === category.value).length, expected[category.value]);
  }
  for (const track of MUSIC_LIBRARY) {
    assert.match(track.url, /^\/music-library\/collection-20261130\/[a-z]+\/[a-z0-9-]+\.mp3$/);
    assert.ok(fs.statSync(path.join(process.cwd(), 'public', track.url)).size > 1000);
  }
  assert.equal(musicCategoryForInvitation('custom'), 'wedding');
});

test('music picker starts with the invitation category and allows changing categories', () => {
  const element = (type, props) => ({ type, props });
  const states = [];
  let cursor = 0;
  let selected = '';
  const Picker = load('components/music/MusicLibrarySelect.tsx', {
    react: { useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === 'function' ? initial() : initial;
      return [states[index], value => { states[index] = value; }];
    } },
    'react/jsx-runtime': { jsx: element, jsxs: element },
  }).default;
  const render = () => { cursor = 0; return Picker({ category: 'birthday', onSelect: url => { selected = url; } }); };
  let tree = render();
  let categorySelect = tree.props.children[0].props.children[1];
  let trackSelect = tree.props.children[1];
  assert.equal(categorySelect.props.value, 'birthday');
  assert.equal(trackSelect.props.children[1].length, 8);
  trackSelect.props.onChange({ target: { value: trackSelect.props.children[1][0].props.value } });
  assert.match(selected, /\/birthday\//);
  categorySelect.props.onChange({ target: { value: 'khitan' } });
  tree = render();
  trackSelect = tree.props.children[1];
  assert.equal(trackSelect.props.children[1].length, 5);
  assert.ok(trackSelect.props.children[1].every(option => option.props.value.includes('/khitan/')));
});

test('aqiqah preserves client content, closing text, media and gifts for Little Moon', async () => {
  const raw = {
    id: 742, slug: 'aqiqah-client-fixture', category: 'aqiqah', theme: 'little-moon-aqiqah', is_active: true, client_id: null,
    baby_name: 'Aisyah Klien', baby_gender: 'P', father_name: 'Ayah Klien', mother_name: 'Ibu Klien',
    birth_date: '2026-12-01', birth_place: 'Pekanbaru', cover_image: '/client-baby.jpg',
    aqiqah_date: '2026-12-08', aqiqah_time: '09.30 WIB', aqiqah_location: 'Alamat klien',
    opening_title: 'Pembuka klien', opening_quote: 'Doa klien', closing_greeting: 'Penutup klien',
    gallery_photos: ['/client-gallery.jpg'], maps_url: 'https://maps.google.com/?q=Pekanbaru', music_url: '/client.mp3',
    gift_bank_name: 'BCA', gift_account_number: '999888777', gift_account_name: 'Ayah Klien',
  };
  const db = {
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: raw, error: null }) }) }) }),
    rpc: () => ({ maybeSingle: async () => ({ data: null }) }),
  };
  const { getInvitationBySlug } = load('lib/invitation.ts', {
    '@/lib/supabase/server': { createClient: async () => db },
    '@/data/public-invitations-fallback.json': [],
  });
  const invitation = await getInvitationBySlug(raw.slug);
  assert.equal(invitation.baby.name, raw.baby_name);
  assert.equal(invitation.baby.gender, 'P');
  assert.equal(invitation.baby.photo, raw.cover_image);
  assert.equal(invitation.parents.father, raw.father_name);
  assert.equal(invitation.parents.mother, raw.mother_name);
  assert.equal(invitation.opening.title, raw.opening_title);
  assert.equal(invitation.opening.quote, raw.opening_quote);
  assert.equal(invitation.closingGreeting, raw.closing_greeting);
  assert.equal(invitation.event.location, raw.aqiqah_location);
  assert.match(invitation.event.rawDate, /2026-12-08T09:30/);
  assert.equal(invitation.gallery[0], raw.gallery_photos[0]);
  assert.equal(invitation.gifts[0].accountNumber, raw.gift_account_number);
  assert.equal(invitation.musicUrl, raw.music_url);
  assert.equal(invitation.mapsUrl, raw.maps_url);
  assert.doesNotMatch(JSON.stringify(invitation), /Muhammad Azzam|Rizky Pratama|Nabila Putri/);
});

function load(file, stubs = {}, globals = {}) {
  const filename = path.resolve(__dirname, '..', file);
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const mod = { exports: {} };
  const context = {
    exports: mod.exports, module: mod, console, process, Buffer, Request, Response,
    URL, Headers, File, AbortSignal, crypto: require('node:crypto').webcrypto,
    require(name) {
      if (name === 'server-only') return {};
      if (name in stubs) return stubs[name];
      if (name === 'next/server') return { NextResponse: { json: Response.json } };
      if (name.startsWith('@/')) return load(name.slice(2) + '.ts', stubs, globals);
      return require(name);
    },
    ...globals,
  };
  vm.runInNewContext(compiled, context, { filename });
  return mod.exports;
}

function dbStub({ user = { id: 'owner' }, role = 'owner', rows = [], rpcError = null } = {}) {
  const db = {
    auth: { getUser: async () => ({ data: { user } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role } }) }) }) }),
    rpc: async () => ({ data: rows, error: rpcError }),
    storage: { from: () => ({ remove: async (files) => { db.removed.push(...files); return { data: files }; } }) },
    removed: [],
  };
  return db;
}

function cleanup(db, fetch) {
  return load('app/api/admin/storage-cleanup/route.ts', {
    '@/lib/supabase/server': { createClient: async () => db },
    '@/lib/r2': { r2PublicUrl: (key) => 'https://media.example/' + key },
    '@/lib/verifiedLegacyMedia': { VERIFIED_LEGACY_MEDIA: [{ name: 'test/a.jpg', bytes: 10 }] },
  }, { fetch });
}
function request(action = 'check', confirmation, origin = 'https://vistiqinvitation.com') {
  return new Request('https://vistiqinvitation.com/api/admin/storage-cleanup', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, offset: 0, confirmation }),
  });
}

const file = { name: 'test/a.jpg', bytes: 10, referenced: false, source_exists: true };
const headOk = async () => new Response(null, { status: 200, headers: { 'content-length': '10' } });

test('cleanup rejects cross-origin, anonymous and non-owner requests', async () => {
  assert.equal((await cleanup(dbStub(), headOk).POST(request('check', null, 'https://evil.example'))).status, 403);
  assert.equal((await cleanup(dbStub({ user: null }), headOk).POST(request())).status, 401);
  assert.equal((await cleanup(dbStub({ role: 'reseller' }), headOk).POST(request())).status, 403);
});

test('already removed sources are counted without any network or deletion', async () => {
  const db = dbStub({ rows: [{ ...file, source_exists: false }] });
  const handler = cleanup(db, async () => { throw new Error('must not fetch'); });
  const result = await (await handler.POST(request())).json();
  assert.equal(result.alreadyRemoved, 1);
  assert.equal(result.eligible, 0);
  assert.equal(result.blocked.length, 0);
  assert.equal(db.removed.length, 0);
});

test('cleanup check never deletes and deletion requires explicit confirmation', async () => {
  const db = dbStub({ rows: [file] });
  const handler = cleanup(db, headOk);
  assert.equal((await (await handler.POST(request())).json()).eligible, 1);
  assert.equal(db.removed.length, 0);
  assert.equal((await handler.POST(request('delete'))).status, 400);
  assert.equal(db.removed.length, 0);
  const result = await (await handler.POST(request('delete', 'DELETE_VERIFIED_SUPABASE_COPIES'))).json();
  assert.equal(result.removed, 1);
  assert.equal(db.removed[0], file.name);
});

test('referenced, changed, missing manifest and failed reference checks fail closed', async () => {
  for (const rows of [[{ ...file, referenced: true }], [{ ...file, bytes: 11 }], []]) {
    const db = dbStub({ rows });
    const result = await (await cleanup(db, headOk).POST(request('delete', 'DELETE_VERIFIED_SUPABASE_COPIES'))).json();
    assert.equal(result.blocked.length, 1);
    assert.equal(db.removed.length, 0);
  }
  const db = dbStub({ rpcError: new Error('unavailable') });
  assert.equal((await cleanup(db, headOk).POST(request())).status, 500);
  assert.equal(db.removed.length, 0);
});

test('wrong R2 byte count blocks deletion', async () => {
  const db = dbStub({ rows: [file] });
  const handler = cleanup(db, async () => new Response(null, { headers: { 'content-length': '9' } }));
  const result = await (await handler.POST(request('delete', 'DELETE_VERIFIED_SUPABASE_COPIES'))).json();
  assert.equal(result.blocked.length, 1);
  assert.equal(db.removed.length, 0);
});

test('payment readiness requires keys and an explicit valid mode', () => {
  const names = ['MIDTRANS_SERVER_KEY','SUPABASE_SERVICE_ROLE_KEY','NEXT_PUBLIC_SUPABASE_URL','MIDTRANS_IS_PRODUCTION','MIDTRANS_SIGNATURE_SECRET_KEY'];
  const previous = names.map((name) => process.env[name]);
  try {
    const { paymentConfigurationStatus } = load('lib/paymentConfiguration.ts');
    for (const name of names) delete process.env[name];
    assert.equal(paymentConfigurationStatus().ready, false);
    process.env.MIDTRANS_SERVER_KEY = 'test-key';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    assert.equal(paymentConfigurationStatus().ready, false);
    process.env.MIDTRANS_IS_PRODUCTION = 'yes';
    assert.equal(paymentConfigurationStatus().ready, false);
    process.env.MIDTRANS_IS_PRODUCTION = 'true';
    assert.equal(paymentConfigurationStatus().mode, 'production');
    assert.equal(paymentConfigurationStatus().ready, false);
    assert.ok(paymentConfigurationStatus().missing.includes('MIDTRANS_SIGNATURE_SECRET_KEY'));
    process.env.MIDTRANS_SIGNATURE_SECRET_KEY = 'test-signature-secret';
    assert.equal(paymentConfigurationStatus().ready, true);
    process.env.MIDTRANS_IS_PRODUCTION = 'false';
    assert.equal(paymentConfigurationStatus().mode, 'sandbox');
  } finally {
    names.forEach((name, i) => previous[i] === undefined ? delete process.env[name] : process.env[name] = previous[i]);
  }
});

test('media uploads require same-origin and an authorized account', async () => {
  const handler = load('app/api/media/presign/route.ts', {
    '@/lib/supabase/server': { createClient: async () => dbStub({ user: null }) },
    '@/lib/r2': {},
  });
  for (const method of ['POST', 'PUT']) {
    const make = (origin) => new Request('https://vistiqinvitation.com/api/media/presign', { method, headers: { Origin: origin } });
    assert.equal((await handler[method](make('https://evil.example'))).status, 403);
    assert.equal((await handler[method](make('https://vistiqinvitation.com'))).status, 401);
  }
});

test('infrastructure subdomains remain reserved and worker previews are platform hosts', () => {
  const { validateSubdomain, isPlatformHostname } = load('lib/customDomain.ts');
  for (const name of ['media', 'cdn', 'preview', 'staging']) assert.ok(validateSubdomain(name));
  assert.equal(validateSubdomain('my-brand'), null);
  assert.equal(isPlatformHostname('vistiq-recovery-preview.vistiqstudio.workers.dev'), true);
  assert.equal(isPlatformHostname('other.workers.dev'), false);
  assert.equal(isPlatformHostname('brand.vistiqinvitation.com'), false);
});

test('system status is owner-only and contains no secret values', async () => {
  const stub = { '@/lib/supabase/server': { createClient: async () => dbStub({ role: 'reseller' }) } };
  assert.equal((await load('app/api/admin/system-status/route.ts', stub).GET()).status, 403);
  stub['@/lib/supabase/server'].createClient = async () => dbStub();
  const response = await load('app/api/admin/system-status/route.ts', stub).GET();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const data = await response.json();
  assert.equal(typeof data.adminServer.configured, 'boolean');
  assert.equal(Object.keys(data.media).sort().join(','), 'configured,missing');
});


test('malformed Unicode payment signatures are rejected without a server exception', async () => {
  const previous = process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
  process.env.MIDTRANS_SIGNATURE_SECRET_KEY = 'test-signature-key';
  try {
    const route = load('app/api/payments/notification/route.ts', {
      '@/lib/paymentPackages': {},
      '@/lib/provisionPaidOrder': {},
      '@/lib/paymentWhatsApp': {},
    });
    const response = await route.POST(new Request('https://vistiqinvitation.com/api/payments/notification', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: 'VSTQ-RS-test', signature_key: 'é'.repeat(128), gross_amount: '79000', status_code: '200' }),
    }));
    assert.equal(response.status, 403);
  } finally {
    if (previous === undefined) delete process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
    else process.env.MIDTRANS_SIGNATURE_SECRET_KEY = previous;
  }
});

test('payment notifications require the independent signature secret before database writes', async () => {
  const names = ['MIDTRANS_SERVER_KEY', 'MIDTRANS_SIGNATURE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'NEXT_PUBLIC_SUPABASE_URL'];
  const previous = names.map(name => process.env[name]);
  try {
    process.env.MIDTRANS_SERVER_KEY = 'new-api-server-key';
    process.env.MIDTRANS_SIGNATURE_SECRET_KEY = 'independent-webhook-secret';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service';
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    let databaseCalls = 0;
    const route = load('app/api/payments/notification/route.ts', {
      '@supabase/supabase-js': { createClient: () => {
        databaseCalls++;
        return { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) };
      } },
      '@/lib/paymentPackages': {}, '@/lib/provisionPaidOrder': {}, '@/lib/paymentWhatsApp': {},
    });
    const body = { order_id: 'VSTQ-IA-test-order', status_code: '200', gross_amount: '20000.00', transaction_status: 'settlement' };
    const signedRequest = (secret, amount = body.gross_amount) => new Request('https://vistiqinvitation.com/api/payments/notification', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, gross_amount: amount, signature_key: require('node:crypto').createHash('sha512').update(body.order_id + body.status_code + body.gross_amount + secret).digest('hex') }),
    });
    let response = await route.POST(signedRequest(process.env.MIDTRANS_SERVER_KEY));
    assert.equal(response.status, 403);
    assert.equal(databaseCalls, 0);
    response = await route.POST(signedRequest(process.env.MIDTRANS_SIGNATURE_SECRET_KEY, '1.00'));
    assert.equal(response.status, 403);
    assert.equal(databaseCalls, 0);
    response = await route.POST(signedRequest(process.env.MIDTRANS_SIGNATURE_SECRET_KEY));
    assert.equal(databaseCalls, 1);
    // Valid signature still cannot authorize an unknown transaction.
    assert.equal((await response.json()).error, 'Invalid reseller client transaction');
    delete process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
    response = await route.POST(signedRequest(process.env.MIDTRANS_SERVER_KEY));
    assert.equal(response.status, 503);
    assert.equal(databaseCalls, 1);
  } finally {
    names.forEach((name, index) => previous[index] === undefined ? delete process.env[name] : process.env[name] = previous[index]);
  }
});

test('authorized media rejects unsupported or oversized files before signing', async () => {
  const route = load('app/api/media/presign/route.ts', {
    '@/lib/supabase/server': { createClient: async () => dbStub({ role: 'client' }) },
    '@/lib/r2': { createR2PresignedPutUrl: () => { throw new Error('must not sign'); } },
  });
  for (const [contentType, fileSize, status] of [['text/html', 100, 400], ['image/jpeg', 9*1024*1024, 413], ['audio/mpeg', 16*1024*1024, 413], ['image/png', -1, 400]]) {
    const response = await route.POST(new Request('https://vistiqinvitation.com/api/media/presign', {
      method: 'POST', headers: { Origin: 'https://vistiqinvitation.com', 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType, fileSize }),
    }));
    assert.equal(response.status, status);
  }
});

test('browser upload falls back to same-origin R2 upload when bucket CORS blocks it', async () => {
  const calls = [];
  const { uploadMediaToR2 } = load('lib/uploadMedia.ts', {}, {
    FormData,
    fetch: async (url, init) => {
      calls.push({ url, method: init.method });
      if (init.method === 'POST') return Response.json({ uploadUrl: 'https://r2.example/upload', publicUrl: 'https://media.example/direct.gif' });
      if (url === 'https://r2.example/upload') throw new TypeError('Failed to fetch');
      assert.ok(init.body instanceof FormData);
      return Response.json({ publicUrl: 'https://media.example/fallback.gif' });
    },
  });
  const file = new File(['GIF89a'], 'photo.gif', { type: 'image/gif' });
  assert.equal(await uploadMediaToR2(file, 'gallery', '123'), 'https://media.example/fallback.gif');
  assert.equal(calls.length, 3);
  assert.equal(calls[2].url, '/api/media/presign');
  assert.equal(calls[2].method, 'PUT');
});

test('platform requests cannot supply their own tenant headers', async () => {
  const { proxy } = load('proxy.ts', {
    'next/server': { NextResponse: { next: ({ request }) => ({ headers: request.headers }) } },
    '@supabase/ssr': {},
  }, { fetch: async () => { throw new Error('Platform host must not query a reseller'); } });
  for (const host of ['vistiqinvitation.com', 'vistiq-recovery-preview.vistiqstudio.workers.dev']) {
    const result = await proxy({
      nextUrl: { pathname: '/' },
      headers: new Headers({ host, 'x-vistiq-reseller-id': 'forged', 'x-vistiq-custom-domain': 'fake.example' }),
    });
    assert.equal(result.headers.has('x-vistiq-reseller-id'), false);
    assert.equal(result.headers.has('x-vistiq-custom-domain'), false);
  }
});

test('inactive reseller domains return a neutral 404 and lookup outages return 503', async () => {
  const previousUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'public-test-key';
  class NextResponse extends Response {}
  try {
    for (const [fetch, expected] of [
      [async () => Response.json([]), 404],
      [async () => new Response(null, { status: 503 }), 503],
    ]) {
      const { proxy } = load('proxy.ts', { 'next/server': { NextResponse }, '@supabase/ssr': {} }, { fetch });
      const result = await proxy({ nextUrl: { pathname: '/' }, headers: new Headers({ host: 'inactive.vistiqinvitation.com' }) });
      assert.equal(result.status, expected);
      assert.match(result.headers.get('cache-control'), /no-store/);
      assert.ok(!(await result.text()).includes('Vistiq'));
    }
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = previousKey;
  }
});

test('origin validation uses public Host behind an internal adapter URL', () => {
  const { isSameOriginRequest } = load('lib/requestOrigin.ts');
  assert.equal(isSameOriginRequest(new Request('https://internal.local/api', {
    headers: { host: 'vistiqinvitation.com', origin: 'https://vistiqinvitation.com' },
  })), true);
  for (const origin of ['https://evil.example', 'null', 'http://vistiqinvitation.com', 'https://vistiqinvitation.com/path']) {
    assert.equal(isSameOriginRequest(new Request('https://internal.local/api', {
      headers: { host: 'vistiqinvitation.com', origin },
    })), false);
  }
});

test('client, reseller and admin invitation share links use the same Vistiq domain', () => {
  const { PUBLIC_INVITATION_ORIGIN, publicInvitationUrl } = load('lib/publicInvitationUrl.ts');
  assert.equal(PUBLIC_INVITATION_ORIGIN, 'https://www.vistiqinvitation.com');
  assert.equal(publicInvitationUrl('lina-rifky'), 'https://www.vistiqinvitation.com/lina-rifky');
  assert.equal(publicInvitationUrl('lina-rifky', 'Bapak Ahmad & Ibu Siti'), 'https://www.vistiqinvitation.com/lina-rifky?to=Bapak%20Ahmad%20%26%20Ibu%20Siti');

  const client = fs.readFileSync(path.resolve(__dirname, '../app/client/page.tsx'), 'utf8');
  const reseller = fs.readFileSync(path.resolve(__dirname, '../app/reseller/invitations/page.tsx'), 'utf8');
  const admin = fs.readFileSync(path.resolve(__dirname, '../app/admin/invitations/page.tsx'), 'utf8');
  assert.match(client, /const invitationUrl=publicInvitationUrl/);
  assert.doesNotMatch(client, /custom_domain_status==="active"/);
  for (const source of [reseller, admin]) {
    assert.match(source, /const url = publicInvitationUrl\(slug\)/);
  }
});

test('guest messages use the selected occasion and never use stale couple names for children', () => {
  const { invitationDisplayName, invitationShareMessage } = load('lib/invitationCopy.ts');
  const url = 'https://www.vistiqinvitation.com/contoh?to=Tamu+Demo';
  const names = { groom_name: 'Rizky', bride_name: 'Nabila', baby_name: 'Alya' };
  for (const [category, occasion] of [['birthday', 'ulang tahun'], ['aqiqah', 'akikah'], ['khitan', 'khitan']]) {
    const invitation = { ...names, category };
    const message = invitationShareMessage('Tamu Demo', url, invitation);
    assert.equal(invitationDisplayName(invitation), 'Alya');
    assert.ok(message.includes(url));
    assert.match(message, new RegExp(occasion, 'i'));
    assert.match(message, /\*Alya\*/);
    assert.doesNotMatch(message, /pernikahan|Rizky|Nabila/i);
  }
  const wedding = { ...names, category: 'wedding' };
  assert.equal(invitationDisplayName(wedding), 'Rizky & Nabila');
  assert.match(invitationShareMessage('Tamu Demo', url, wedding), /pernikahan \*Rizky & Nabila\*/);
  assert.equal(invitationDisplayName({ category: 'khitan' }), 'Undangan Khitan');
});

// Billing regressions: a brand subscription pays for brand access, while each
// new invitation still needs its own activation payment.
test('paid Reseller and Mitra Brand orders both provision per-invitation billing', async () => {
  for (const packageId of ['reseller', 'reseller-brand']) {
    let resellerRow;
    const db = {
      rpc: () => ({ maybeSingle: async () => ({ data: {
        order_id: 'test-order', package_id: packageId, package_name: 'Test',
        customer_name: 'Test', customer_email: 'test@example.com', customer_phone: '08123456789',
      } }) }),
      auth: {
        admin: { createUser: async () => ({ data: { user: { id: 'new-user' } } }) },
        resetPasswordForEmail: async () => ({ error: null }),
      },
      from: (table) => ({
        insert: async (row) => { assert.equal(table, 'resellers'); resellerRow = row; return { error: null }; },
        update: () => ({ eq: async () => ({ error: null }) }),
      }),
    };
    await load('lib/provisionPaidOrder.ts').provisionPaidOrder(db, 'test-order', 'https://vistiqinvitation.com');
    assert.equal(resellerRow.billing_model, 'per_invitation');
    assert.equal(resellerRow.commission_percent, 0);
    assert.equal(resellerRow.package, packageId === 'reseller-brand' ? 'reseller_brand' : 'reseller');
    assert.equal(resellerRow.brand_active, packageId === 'reseller-brand');
    assert.equal(resellerRow.brand_expires_at, null);
  }
});

test('only current packages can be sold while historical Mitra Brand orders stay readable', () => {
  const { PAYMENT_PACKAGES, isPaymentPackage, packageFromOrderId } = load('lib/paymentPackages.ts', { './resellerBilling': load('lib/resellerBilling.ts') });
  assert.equal(PAYMENT_PACKAGES.reseller.amount, 149000);
  assert.equal(isPaymentPackage('reseller-brand'), false);
  assert.equal(PAYMENT_PACKAGES['reseller-brand'], undefined);
  assert.equal(packageFromOrderId('VSTQ-RB-historical')[0], 'reseller-brand');
});

test('monthly and per-invitation brand accounts cannot use free invitation activation', async () => {
  const previous = { ...process.env };
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  try {
    for (const model of ['monthly_subscription', 'per_invitation', 'legacy_commission', null]) {
      const db = { from: (table) => {
        assert.equal(table, 'resellers', 'must reject before reading or updating invitations');
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: {
          id: 'brand', package: 'reseller_brand', status: 'active', brand_active: true,
          brand_expires_at: new Date(Date.now() + 86400000).toISOString(), billing_model: model,
        } }) }) }) };
      } };
      const route = load('app/api/reseller/activate/route.ts', {
        '@/lib/supabase/dal': { getSessionProfile: async () => ({ id: 'reseller-user', role: 'reseller' }) },
        '@supabase/supabase-js': { createClient: () => db },
      });
      const response = await route.POST(new Request('https://vistiqinvitation.com/api/reseller/activate', {
        method: 'POST', body: JSON.stringify({ target: 'invitation', id: 123 }),
      }));
      assert.equal(response.status, 409);
      assert.match((await response.json()).error, /20\.000/);
    }
  } finally { process.env = previous; }
});

test('activation payments accept active Reseller and lifetime Mitra Brand accounts regardless of stale expiry', async () => {
  const previous = { ...process.env };
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'test-service-key', MIDTRANS_SERVER_KEY: 'test-key' });
  try {
    for (const [pkg, expires, expected] of [
      ['reseller', null, 404],
      ['reseller_brand', new Date(Date.now() + 86400000).toISOString(), 404],
      ['reseller_brand', new Date(Date.now() - 86400000).toISOString(), 404],
    ]) {
      const db = { from: (table) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data:
        table === 'resellers' ? { id: 'reseller', package: pkg, billing_model: 'per_invitation', status: 'active', brand_active: true, brand_expires_at: expires } : null,
      }) }) }) }) };
      const route = load('app/api/reseller/invitation-activation/route.ts', {
        '@/lib/paymentConfiguration': { paymentConfigurationStatus: () => ({ ready: true }) },
        '@/lib/supabase/dal': { getSessionProfile: async () => ({ id: 'reseller-user', role: 'reseller' }) },
        '@supabase/supabase-js': { createClient: () => db },
      });
      const response = await route.POST(new Request('https://vistiqinvitation.com/api/reseller/invitation-activation', {
        method: 'POST', body: JSON.stringify({ invitationId: 123 }),
      }));
      assert.equal(response.status, expected);
    }
  } finally { process.env = previous; }
});

test('retired brand accounts cannot receive new manual package bills', async () => {
  const helper = load('lib/createManualPackageOrder.ts', {
    '@/lib/paymentPackages': load('lib/paymentPackages.ts', { './resellerBilling': load('lib/resellerBilling.ts') }),
  });
  const db = { from: () => { throw new Error('must reject before creating a bill'); } };
  await assert.rejects(helper.createManualPackageOrder(db, {
    resellerId: 'brand', package: 'reseller_brand', name: 'Brand', email: 'brand@example.com', whatsapp: '08123456789',
  }), /tanpa tagihan pendaftaran atau bulanan/);
});

test('client handoff clearly separates private login details from the guest link', () => {
  const { clientHandoffMessage, CLIENT_LOGIN_URL } = load('lib/clientHandoff.ts');
  const message = clientHandoffMessage({ name: 'Client', email: 'client@example.test', password: 'temporary', invitationUrl: 'https://www.vistiqinvitation.com/contoh', invitationActive: false });
  assert.match(message, /AKUN LOGIN CLIENT \(khusus Anda\)/);
  assert.ok(message.includes(CLIENT_LOGIN_URL));
  assert.match(message, /Jangan bagikan informasi login kepada tamu/);
  assert.match(message, /LINK UNDANGAN UNTUK TAMU/);
  assert.match(message, /sedang disiapkan/);
  assert.doesNotMatch(message, /Link ini siap dibagikan/);
  const existing = clientHandoffMessage({ name: 'Client', email: 'client@example.test', kind: 'invitation' });
  assert.match(existing, /password akun yang sudah Anda terima sebelumnya/);
  assert.doesNotMatch(existing, /Password: undefined/);
});

test('WhatsApp handoff requires a valid recipient and safely encodes the private message', () => {
  const { clientHandoffWhatsApp } = load('lib/clientHandoff.ts');
  const link = new URL(clientHandoffWhatsApp('0812-3456-7890', 'Login\nEmail: a+b@example.test\nPassword: a&b?'));
  assert.equal(link.pathname, '/6281234567890');
  assert.equal(link.searchParams.get('text'), 'Login\nEmail: a+b@example.test\nPassword: a&b?');
  assert.equal(clientHandoffWhatsApp('', 'private'), null);
  assert.equal(clientHandoffWhatsApp('123', 'private'), null);
});

function handoffHarness(writeText, whatsapp = '', data = {}) {
  const states = []; let cursor = 0; let closed = 0;
  const element = (type, props) => ({ type, props: props || {} });
  const Dialog = load('components/clients/ClientHandoffDialog.tsx', {
    react: {
      useEffect: () => {}, useRef: () => ({ current: null }),
      useState(initial) {
        const index = cursor++;
        if (!(index in states)) states[index] = initial;
        return [states[index], (value) => { states[index] = typeof value === 'function' ? value(states[index]) : value; }];
      },
    },
    'react/jsx-runtime': { jsx: element, jsxs: element },
    './client-handoff.module.css': {},
  }, { navigator: { clipboard: { writeText } } }).default;
  function render() { cursor = 0; return Dialog({ name: 'Client', email: 'client@example.test', password: 'sample-only', whatsapp, ...data, onClose: () => closed++ }); }
  function find(tree, predicate) {
    if (!tree || typeof tree !== 'object') return;
    if (Array.isArray(tree)) { for (const node of tree) { const hit = find(node, predicate); if (hit) return hit; } return; }
    if (predicate(tree)) return tree;
    return find(tree.props?.children, predicate);
  }
  return { render, find, closed: () => closed };
}

test('handoff cannot close by Escape or continue until clipboard copying succeeds', async () => {
  let copied = '';
  const h = handoffHarness(async text => { copied = text; });
  let tree = h.render();
  assert.equal(h.find(tree, e => e.type === 'button' && e.props.children === 'Selesai, Kembali ke Dashboard').props.disabled, true);
  let prevented = false;
  tree.props.onCancel({ preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true); assert.equal(h.closed(), 0);
  await h.find(tree, e => e.type === 'button' && e.props.children === 'Salin Info Login untuk Client').props.onClick();
  assert.match(copied, /client@example.test/);
  tree = h.render();
  const finish = h.find(tree, e => e.type === 'button' && e.props.children === 'Selesai, Kembali ke Dashboard');
  assert.equal(finish.props.disabled, false); finish.props.onClick(); assert.equal(h.closed(), 1);
});

test('clipboard failure keeps the dialog locked and allows a real manual-copy fallback', async () => {
  const h = handoffHarness(async () => { throw Error('clipboard denied'); });
  let tree = h.render();
  await h.find(tree, e => e.type === 'button' && e.props.children === 'Salin Info Login untuk Client').props.onClick();
  tree = h.render();
  assert.equal(h.find(tree, e => e.type === 'button' && e.props.children === 'Selesai, Kembali ke Dashboard').props.disabled, true);
  const fallback = h.find(tree, e => e.type === 'textarea');
  assert.ok(fallback); fallback.props.onCopy(); tree = h.render();
  assert.equal(h.find(tree, e => e.type === 'button' && e.props.children === 'Selesai, Kembali ke Dashboard').props.disabled, false);
});

test('WhatsApp preparation unlocks continue without claiming the message was sent', () => {
  const h = handoffHarness(async () => {}, '081234567890');
  let tree = h.render();
  h.find(tree, e => e.type === 'a' && e.props.children === 'Buka WhatsApp Client').props.onClick();
  tree = h.render();
  assert.equal(h.find(tree, e => e.type === 'button' && e.props.children === 'Selesai, Kembali ke Dashboard').props.disabled, false);
  assert.match(h.find(tree, e => e.props.role === 'status').props.children, /Tekan Kirim di WhatsApp/);
});

test('client messages never include dashboard-only activation instructions', () => {
  const { clientHandoffMessage } = load('lib/clientHandoff.ts');
  for (const kind of ['created', 'reset', 'invitation']) {
    const message = clientHandoffMessage({
      kind, name: 'Client', email: 'client@example.test', password: 'sample-only',
      invitationUrl: kind === 'invitation' ? 'https://www.vistiqinvitation.com/contoh' : undefined,
      invitationActive: false,
      resellerNote: 'Lalu bayar aktivasi Rp20.000 saat siap dipublikasikan. INSTRUKSI_INTERNAL',
    });
    assert.doesNotMatch(message, /20[.,]?000|aktivasi|INSTRUKSI_INTERNAL/i);
    assert.match(message, /client@example.test/);
    assert.match(message, /https:\/\/www.vistiqinvitation.com\/login/);
  }
});

test('copy and WhatsApp share only the client message, including when a custom message is supplied', async () => {
  for (const message of [undefined, 'Halo Client, berikut akun login Anda: client@example.test']) {
    let copied = '';
    const h = handoffHarness(async value => { copied = value; }, '081234567890', {
      message, resellerNote: 'Reseller wajib bayar aktivasi Rp20.000. INSTRUKSI_INTERNAL',
    });
    const tree = h.render();
    const whatsapp = h.find(tree, e => e.type === 'a' && e.props.children === 'Buka WhatsApp Client');
    const sentText = new URL(whatsapp.props.href).searchParams.get('text');
    assert.doesNotMatch(sentText, /20[.,]?000|aktivasi|INSTRUKSI_INTERNAL/i);
    await h.find(tree, e => e.type === 'button' && e.props.children === 'Salin Info Login untuk Client').props.onClick();
    assert.equal(copied, sentText);
    assert.match(copied, /client@example.test/);
    assert.ok(h.find(tree, e => e.type === 'p' && e.props.children === 'Reseller wajib bayar aktivasi Rp20.000. INSTRUKSI_INTERNAL'));
  }
});
