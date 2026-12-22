import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DIRECTORY = 'https://tn.nic.in/publication/list-of-websites/';
const cors = { 'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods':'POST, OPTIONS', 'Content-Type':'application/json' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const getJson = async (url: string) => { const r = await fetch(url, { headers: { Accept:'application/json' }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
const registeredDomain = (host: string) => { const parts = host.split('.'); return ['gov.in','co.in','org.in','net.in','ac.in','edu.in','nic.in'].some(s => host.endsWith(`.${s}`)) ? parts.slice(-3).join('.') : parts.slice(-2).join('.'); };

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return reply({ error:'Method not allowed' }, 405);
  const projectUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!projectUrl || !serviceKey) return reply({ error:'Server configuration incomplete' }, 500);
  const db = createClient(projectUrl, serviceKey);
  const { data: current } = await db.from('directory_scan_runs').select('*').eq('id', 1).maybeSingle();
  if (current?.last_success_at && Date.now() - Date.parse(current.last_success_at) < 6 * 3600000) return reply({ ok:true, skipped:true, ...current });
  try {
    const page = await fetch(DIRECTORY, { signal: AbortSignal.timeout(12000) });
    if (!page.ok) throw new Error(`Official directory returned HTTP ${page.status}`);
    const html = await page.text();
    const start = html.indexOf('<li><a href="https://www.tn.gov.in"');
    const end = html.indexOf('( All the websites', start);
    if (start < 0 || end < 0) throw new Error('Official directory layout changed');
    const section = html.slice(start, end);
    const entries = [...section.matchAll(/<li>\s*<a href="(https?:\/\/[^" ]+)"[^>]*>([^<]+)<\/a>/gi)]
      .map(match => { const parsed = new URL(match[1]); return { hostname: parsed.hostname.toLowerCase(), site_name: match[2].replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&').trim(), source_url: DIRECTORY }; })
      .filter(entry => /^[a-z0-9.-]+$/.test(entry.hostname));
    const unique = [...new Map(entries.map(entry => [entry.hostname, entry])).values()];
    if (unique.length < 10 || unique.length > 100) throw new Error('Official directory returned an unexpected number of sites');
    const rdapCache = new Map<string, Promise<unknown>>();
    const rows = [];
    for (let i = 0; i < unique.length; i += 5) {
      const batch = unique.slice(i, i + 5);
      const results = await Promise.all(batch.map(async entry => {
        const root = registeredDomain(entry.hostname);
        if (!rdapCache.has(root)) rdapCache.set(root, getJson(`https://rdap.org/domain/${encodeURIComponent(root)}`).catch(() => null));
        const [rdap, dns] = await Promise.all([rdapCache.get(root), getJson(`https://dns.google/resolve?name=${encodeURIComponent(entry.hostname)}&type=A`).catch(() => null)]);
        const events = Array.isArray((rdap as { events?: unknown[] })?.events) ? (rdap as { events: { eventAction: string; eventDate: string }[] }).events : [];
        const registration = events.find(event => event.eventAction === 'registration')?.eventDate || null;
        const registrar = Array.isArray((rdap as { entities?: unknown[] })?.entities) ? (rdap as { entities: { roles?: string[]; vcardArray?: [string, unknown[][]] }[] }).entities.find(entity => entity.roles?.includes('registrar')) : null;
        const registrarName = registrar?.vcardArray?.[1]?.find(field => field[0] === 'fn')?.[3] || null;
        const resolves = (dns as { Status?: number; Answer?: { type: number }[] })?.Status === 0 && Array.isArray((dns as { Answer?: unknown[] })?.Answer) && (dns as { Answer: { type: number }[] }).Answer.some(answer => answer.type === 1);
        return { ...entry, registration_date: registration, domain_age_days: registration ? Math.max(0, Math.floor((Date.now() - Date.parse(registration)) / 86400000)) : null, registrar: registrarName, dns_resolves: resolves, checked_at: new Date().toISOString(), lookup_error: !rdap && !dns ? 'Registration and DNS lookup unavailable' : null };
      }));
      rows.push(...results);
    }
    const { error: saveError } = await db.from('directory_sites').upsert(rows, { onConflict:'hostname' });
    if (saveError) throw saveError;
    const status = { id:1, last_success_at:new Date().toISOString(), discovered_count:unique.length, scanned_count:rows.length, error_message:null };
    const { error: statusError } = await db.from('directory_scan_runs').upsert(status);
    if (statusError) throw statusError;
    return reply({ ok:true, ...status });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Scan failed';
    await db.from('directory_scan_runs').upsert({ id:1, error_message:message });
    return reply({ error:message }, 502);
  }
});
