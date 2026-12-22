import assert from 'node:assert/strict';
import type { BrowserContext } from 'playwright';

export const QA_ACCOUNT_ORIGIN = 'https://lexcoria-native-qa.supabase.co';
export const QA_ACCOUNT_KEY = 'sb_publishable_lexcoria_isolated_qa';
export const QA_AUTH_ORIGIN = 'https://accounts.example.test';
const parentId = '00000000-0000-4000-8000-000000000001';
const childId = '00000000-0000-4000-8000-000000000002';
const learners = [{ id: childId, nickname: 'Rowan' }, { id: '00000000-0000-4000-8000-000000000003', nickname: 'Alex' }];

export async function installIOSAccountFixture(context: BrowserContext, avatarId: string, { signedIn = true, access = true, native = false, origin = QA_ACCOUNT_ORIGIN } = {}) {
  const requests: { path: string; body: Record<string, unknown> | null }[] = [];
  const claims = { sub: parentId, role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 };
  const token = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.test-signature`;
  const user = { id: parentId, email: 'parent@example.test', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} };
  const session = { access_token: token, refresh_token: 'isolated-qa-refresh-token', token_type: 'bearer', expires_in: 3600, expires_at: claims.exp, user };
  let revision = 0;
  let saved: unknown = null;
  const acknowledged = new Set<unknown>();
  const storageKey = `sb-${new URL(origin).hostname.split('.')[0]}-auth-token`;
  await context.route(url => url.origin === origin && /^\/(auth|rest)\/v1\//.test(url.pathname), async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const body = request.method() === 'POST' || request.method() === 'PUT' ? request.postDataJSON() as Record<string, unknown> : null;
    requests.push({ path, body });
    const fulfill = (value: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: {
      'access-control-allow-origin': request.headers().origin || '*',
      'access-control-allow-headers': request.headers()['access-control-request-headers'] || 'authorization, apikey, content-type, x-client-info, x-supabase-api-version',
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'access-control-allow-credentials': 'true',
    }, body: JSON.stringify(value) });
    if (request.method() === 'OPTIONS') { await fulfill(null); return; }
    if (path === '/auth/v1/token') {
      if (new URL(request.url()).searchParams.get('grant_type') === 'password' &&
          (body?.email !== user.email || body.password !== 'Isolated-test-password')) {
        await fulfill({ error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
      } else {
        await fulfill(session);
      }
      return;
    }
    if (path === '/auth/v1/user') { await fulfill(user); return; }
    if (path === '/auth/v1/recover' || path === '/auth/v1/logout') { await fulfill({}); return; }
    if (path === '/auth/v1/signup') { await fulfill({ user, session: null }); return; }
    if (path === '/rest/v1/rpc/has_game_access') {
      assert.equal(body?.product, 'english');
      await fulfill(access); return;
    }
    if (path === '/rest/v1/child_profiles') { await fulfill(learners); return; }
    if (path === '/rest/v1/child_progress') { await fulfill(saved); return; }
    if (path === '/rest/v1/rpc/save_child_progress') {
      assert.equal(body?.game_code, 'english');
      assert.equal(body?.target_child, childId);
      if (acknowledged.has(body?.request_id)) { await fulfill(revision); return; }
      assert.equal(body?.expected_revision, revision);
      revision++;
      acknowledged.add(body.request_id);
      saved = { player: body.player_data, progression: body.progression_data, revision, last_request_id: body.request_id };
      await fulfill(revision); return;
    }
    if (path === '/rest/v1/rpc/create_child_profile') { await fulfill({ id: 'qa-new-learner' }); return; }
    if (path === '/rest/v1/rpc/request_account_deletion') { await fulfill(null); return; }
    throw new Error(`Unmocked account request: ${request.method()} ${path}`);
  });
  await context.addInitScript({ content: `
    const { signedIn, session, childId, parentId, avatarId, native, storageKey } = ${JSON.stringify({ signedIn, session, childId, parentId, avatarId, native, storageKey })};
    localStorage.setItem('maths_quest_player_v2', JSON.stringify({ playerName: 'Rowan', avatarId, level: 30 }));
    if (signedIn) {
      localStorage.setItem(storageKey, JSON.stringify(session));
      sessionStorage.setItem('legends-child:' + parentId, childId);
    }
    if (native) {
      const bridgeWindow = window;
      bridgeWindow.CapacitorCustomPlatform = { name: 'ios' };
      bridgeWindow.Capacitor = {
        PluginHeaders: [{ name: 'App', methods: [{ name: 'getState', rtype: 'promise' }, { name: 'addListener' }, { name: 'removeListener', rtype: 'promise' }] }],
        nativePromise: async () => ({ isActive: true }),
        nativeCallback: (_plugin, method, _options, callback) => {
          if (method === 'addListener') bridgeWindow.__iosState = callback;
          return 'lexcoria-qa-listener';
        },
      };
    }
  ` });
  return requests;
}
