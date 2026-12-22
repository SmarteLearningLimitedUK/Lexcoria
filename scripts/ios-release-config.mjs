import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { loadEnv } from 'vite';

export function validateIOSReleaseConfig(env) {
  for (const name of ['VITE_SUPABASE_URL', 'VITE_IOS_AUTH_ORIGIN']) {
    assert.ok(env[name], `Set ${name} before packaging a configured app`);
    const url = new URL(env[name]);
    assert.equal(url.protocol, 'https:', `${name} must use HTTPS`);
    assert.ok(!url.username && !url.password, `${name} must not contain credentials`);
    assert.ok(url.pathname === '/' && !url.search && !url.hash, `${name} must be an origin`);
    assert.ok(!/^(localhost|127\.|\[::1\])|(^|\.)(example\.com|test|invalid|localhost)$/i.test(url.hostname), `${name} must not use a fixture host`);
  }
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (key.startsWith('sb_publishable_')) {
    assert.ok(key.length > 30, 'Set a complete public Supabase key');
  } else {
    assert.ok(key.startsWith('eyJ'), 'Use a public Supabase publishable or anon key');
    const claims = JSON.parse(Buffer.from(key.split('.')[1] || '', 'base64url').toString('utf8'));
    assert.equal(claims.role, 'anon', 'Never bundle a privileged Supabase key');
  }
  assert.notEqual(String(env.VITE_ALLOW_GAME_PREVIEW).toLowerCase(), 'true', 'Disable preview access before packaging');
  for (const name of Object.keys(env)) {
    if (name.startsWith('VITE_') && /SECRET|SERVICE_ROLE|PRIVATE_KEY|SIGNING_PASSWORD/i.test(name)) {
      assert.ok(!env[name], `Remove private client setting ${name}`);
    }
  }
}

export function readIOSReleaseEnv() {
  return { ...loadEnv('production', '.', 'VITE_'), ...loadEnv('ios', '.', 'VITE_'), ...Object.fromEntries(Object.entries(process.env).filter(([name]) => name.startsWith('VITE_'))) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  validateIOSReleaseConfig(readIOSReleaseEnv());
  console.log('PASS configured iOS public account settings; no preview access or exposed private settings');
}
