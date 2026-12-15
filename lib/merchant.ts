// All fields are deliberately opt-in and intended for publication.
function secureUrl(value?: string) {
  try {
    const url = new URL(value ?? '');
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
export function merchantInfo(env: Record<string, string | undefined> = process.env) {
  const name = env.MERCHANT_NAME?.trim() || '';
  const filing = env.SITE_ICP_NUMBER?.trim() || '';
  const license = secureUrl(env.MERCHANT_LICENSE_URL);
  const email = env.SUPPORT_EMAIL?.trim() || '';
  const phone = env.SUPPORT_PHONE?.trim() || '';
  return {
    name,
    filing,
    license,
    email: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) ? email : '',
    phone: /^[+\d][\d() -]{5,23}$/.test(phone) ? phone : '',
  };
}
