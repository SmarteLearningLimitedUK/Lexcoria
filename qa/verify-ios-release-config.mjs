import assert from 'node:assert/strict';
import { validateIOSReleaseConfig } from '../scripts/ios-release-config.mjs';

const valid = {
  VITE_SUPABASE_URL: 'https://project.supabase.co',
  VITE_IOS_AUTH_ORIGIN: 'https://satslegends.com',
  VITE_SUPABASE_PUBLISHABLE_KEY: `sb_publishable_${'a'.repeat(32)}`,
};
validateIOSReleaseConfig(valid);
const anonKey = `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url')}.signature`;
validateIOSReleaseConfig({ ...valid, VITE_SUPABASE_PUBLISHABLE_KEY: anonKey });
for (const invalid of [
  { VITE_SUPABASE_URL: '' },
  { VITE_IOS_AUTH_ORIGIN: 'http://satslegends.com' },
  { VITE_IOS_AUTH_ORIGIN: 'https://user:password@satslegends.com' },
  { VITE_IOS_AUTH_ORIGIN: 'https://satslegends.com/account' },
  { VITE_SUPABASE_URL: 'https://account.test' },
  { VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_not-public' },
  { VITE_SUPABASE_PUBLISHABLE_KEY: anonKey.replace(Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url'), Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url')) },
  { VITE_ALLOW_GAME_PREVIEW: 'true' },
  { VITE_SUPABASE_SERVICE_ROLE_KEY: 'not-for-clients' },
]) {
  assert.throws(() => validateIOSReleaseConfig({ ...valid, ...invalid }));
}
console.log('PASS iOS packaging preflight: public keys accepted; nine unsafe configurations rejected');
