import { readFileSync } from 'node:fs';

const phone = process.argv[2];
if (!/^\+\d{10,15}$/.test(phone || '')) throw new Error('Pass an E.164 phone number');
const entries = Object.fromEntries(readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/).map(line => line.match(/^([^#=]+)=(.*)$/)).filter(Boolean).map(match => [match[1], match[2]]));
const response = await fetch(`${entries.EXPO_PUBLIC_SUPABASE_URL}/auth/v1/otp`, { method: 'POST', headers: { apikey: entries.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ phone }), signal: AbortSignal.timeout(12000) });
const payload = await response.json().catch(() => null);
console.log(`otp-request: HTTP ${response.status}; code=${payload?.error_code || payload?.code || 'none'}; message=${payload?.msg || payload?.error_description || payload?.message || 'none'}`);
if (!response.ok) process.exitCode = 1;
