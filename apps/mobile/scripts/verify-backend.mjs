import { readFileSync } from 'node:fs';

const entries = Object.fromEntries(readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/).map(line => line.match(/^([^#=]+)=(.*)$/)).filter(Boolean).map(match => [match[1], match[2]]));
const base = entries.EXPO_PUBLIC_SUPABASE_URL;
const key = entries.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!base?.startsWith('https://') || !key?.startsWith('sb_publishable_')) throw new Error('Mobile public Supabase configuration is missing or invalid');

async function request(path, body) {
  const response = await fetch(`${base}${path}`, { method: body ? 'POST' : 'GET', headers: { apikey: key, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(12000) });
  const payload = await response.json().catch(() => null);
  return { status: response.status, payload };
}
function report(name, result) {
  const rows = Array.isArray(result.payload) ? result.payload : null;
  const code = rows ? undefined : result.payload?.code || result.payload?.error_code || result.payload?.error;
  console.log(`${name}: HTTP ${result.status}; ${rows ? `rows=${rows.length}; fields=${Object.keys(rows[0] || {}).sort().join(',')}` : `code=${code || 'none'}`}`);
  return rows;
}

const lat = 11.0168;
const lng = 76.9558;
const common = { p_lat: lat, p_lng: lng, p_query: null, p_category_slug: null, p_limit: 5, p_offset: 0 };
const health = await request('/auth/v1/health');
console.log(`auth-health: HTTP ${health.status}; status=${health.payload?.status || 'unknown'}`);
let shops = await request('/rest/v1/rpc/discover_nearby_shops', { ...common, p_radius_km: 7, p_min_results: 3 });
if (shops.payload?.code === 'PGRST202') shops = await request('/rest/v1/rpc/get_customer_visible_shops', common);
const primaryShopRows = report('shop-discovery', shops);
report('product-discovery', await request('/rest/v1/rpc/get_customer_visible_products', common));
report('product-search', await request('/rest/v1/rpc/get_customer_visible_products', { ...common, p_query: 'coffee' }));
let alternateShops = await request('/rest/v1/rpc/discover_nearby_shops', { ...common, p_lat: 13.0827, p_lng: 80.2707, p_radius_km: 7, p_min_results: 3 });
if (alternateShops.payload?.code === 'PGRST202') alternateShops = await request('/rest/v1/rpc/get_customer_visible_shops', { ...common, p_lat: 13.0827, p_lng: 80.2707 });
const alternateShopRows = report('alternate-location-shop-discovery', alternateShops);
if (primaryShopRows && alternateShopRows) console.log(`location-changes-shop-set: ${primaryShopRows.map(row => row.id).join('|') !== alternateShopRows.map(row => row.id).join('|')}`);
