import { loadEnvFile } from 'node:process';
import { existsSync } from 'node:fs';
import { merchantInfo } from '../lib/merchant';
for (const path of ['.env.local', '.env']) if (existsSync(path)) loadEnvFile(path);
const m = merchantInfo();
const checks = [
  [!!m.name, '运营主体 MERCHANT_NAME'],
  [!!m.filing, 'ICP备案号 SITE_ICP_NUMBER'],
  [!!m.license, '营业执照公示网址 MERCHANT_LICENSE_URL (HTTPS)'],
  [!!(m.phone || m.email), '公开客服 SUPPORT_PHONE 或 SUPPORT_EMAIL'],
  [!!process.env.GITHUB_CLIENT_ID && !!process.env.GITHUB_CLIENT_SECRET, 'GitHub 登录配置'],
] as const;
for (const [ok, message] of checks) console.log(ok ? '[已设置]' : '[待检查]', message);
console.log('仅检查本地配置，未验证材料真实性或发起签约。还需人工核实经营范围、备案主体和线上服务。');
if (checks.some(([ok]) => !ok)) process.exitCode = 1;
