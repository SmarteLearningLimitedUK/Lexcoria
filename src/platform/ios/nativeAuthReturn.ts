export function accountReturnUrl(path: '/auth/callback' | '/reset-password'): string {
  let target: URL;
  try { target = new URL(import.meta.env.VITE_IOS_AUTH_ORIGIN || ''); }
  catch { throw new Error('Email recovery is being connected. Please try again later.'); }
  if (target.protocol !== 'https:' || target.username || target.password) {
    throw new Error('Email recovery is being connected. Please try again later.');
  }
  return new URL(path, target.origin).href;
}
