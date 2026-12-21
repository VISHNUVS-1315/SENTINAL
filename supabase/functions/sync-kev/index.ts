import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const FEED_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return respond({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anonKey || !serviceKey) return respond({ error: 'Server configuration is incomplete' }, 500);

  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return respond({ error: 'Authentication required' }, 401);
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: authError } = await caller.auth.getUser();
  if (authError || !user) return respond({ error: 'Invalid session' }, 401);

  const admin = createClient(url, serviceKey);
  const { data: state } = await admin.from('feed_runs').select('last_success_at').eq('source_name', 'CISA KEV').maybeSingle();
  if (state?.last_success_at && Date.now() - Date.parse(state.last_success_at) < 60 * 60 * 1000) {
    return respond({ ok: true, skipped: true, last_success_at: state.last_success_at });
  }

  try {
    const feedResponse = await fetch(FEED_URL, { headers: { 'Accept': 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (!feedResponse.ok) throw new Error(`CISA feed returned HTTP ${feedResponse.status}`);
    const feed = await feedResponse.json();
    if (!Array.isArray(feed.vulnerabilities)) throw new Error('Unexpected CISA feed format');
    const newest = [...feed.vulnerabilities]
      .filter((v) => v.cveID && v.dateAdded)
      .sort((a, b) => String(b.dateAdded).localeCompare(String(a.dateAdded)))
      .slice(0, 150);
    const now = new Date().toISOString();
    const rows = newest.map((v) => {
      const ransomware = String(v.knownRansomwareCampaignUse || '').toLowerCase() === 'known';
      const dueSoon = v.dueDate && Date.parse(v.dueDate) <= Date.now() + 14 * 86400000;
      return {
        id: String(v.cveID),
        title: String(v.vulnerabilityName || `${v.cveID} known exploited vulnerability`),
        summary: String(v.shortDescription || v.requiredAction || 'See the official CISA catalog entry.'),
        source_name: 'CISA KEV',
        source_url: `https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext=${encodeURIComponent(v.cveID)}`,
        category: 'Known exploited vulnerability',
        severity: ransomware || dueSoon ? 'Critical' : 'High',
        vendor: String(v.vendorProject || ''),
        product: String(v.product || ''),
        published_at: new Date(`${v.dateAdded}T00:00:00Z`).toISOString(),
        due_date: v.dueDate || null,
        ransomware_use: String(v.knownRansomwareCampaignUse || 'Unknown'),
        metadata: { required_action: v.requiredAction || null, notes: v.notes || null },
        fetched_at: now,
      };
    });
    const { error: upsertError } = await admin.from('signals').upsert(rows, { onConflict: 'id' });
    if (upsertError) throw upsertError;
    const { error: runError } = await admin.from('feed_runs').upsert({ source_name: 'CISA KEV', last_success_at: now, records_processed: rows.length, error_message: null });
    if (runError) throw runError;
    return respond({ ok: true, records_processed: rows.length, last_success_at: now });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown feed error';
    await admin.from('feed_runs').upsert({ source_name: 'CISA KEV', error_message: message });
    return respond({ error: message }, 502);
  }
});
