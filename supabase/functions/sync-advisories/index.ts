import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const FEED_URL = 'https://www.cisa.gov/cybersecurity-advisories/all.xml';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const respond = (body: unknown, status=200) => new Response(JSON.stringify(body), { status, headers: cors });
const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'i'))?.[1]?.trim() || '';
const decode = (value: string) => value.replace(/&quot;/g,'"').replace(/&#39;|&#039;/g,"'").replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
const plain = (value: string) => decode(decode(value).replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();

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
  const { data: state } = await admin.from('feed_runs').select('last_success_at').eq('source_name','CISA Advisories').maybeSingle();
  if (state?.last_success_at && Date.now()-Date.parse(state.last_success_at)<60*60*1000) return respond({ ok:true, skipped:true, last_success_at:state.last_success_at });
  try {
    const response = await fetch(FEED_URL, { headers:{ Accept:'application/rss+xml' }, signal:AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error(`CISA advisory feed returned HTTP ${response.status}`);
    const xml = await response.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0,30);
    if (!items.length) throw new Error('No advisory items found in CISA feed');
    const now = new Date().toISOString();
    const rows = items.map((match) => {
      const item = match[1];
      const sourceUrl = decode(tag(item,'link'));
      const title = plain(tag(item,'title'));
      const description = plain(tag(item,'description')).slice(0,900);
      const published = Date.parse(tag(item,'pubDate'));
      const slug = sourceUrl.split('/').filter(Boolean).at(-1) || title.toLowerCase().replace(/[^a-z0-9]+/g,'-');
      return {
        id:`CISA-ADV-${slug}`.slice(0,180), title,
        summary:description || 'Read the official CISA advisory for details.',
        source_name:'CISA Advisories', source_url:sourceUrl,
        category:'Cybersecurity advisory',
        severity:/ransomware|critical|actively exploited/i.test(title) ? 'High' : 'Medium',
        vendor:null, product:null,
        published_at:Number.isFinite(published)?new Date(published).toISOString():now,
        due_date:null, ransomware_use:null,
        metadata:{}, fetched_at:now,
      };
    }).filter((r) => r.title && r.source_url.startsWith('https://www.cisa.gov/'));
    const { error: upsertError } = await admin.from('signals').upsert(rows,{onConflict:'id'});
    if (upsertError) throw upsertError;
    const { error: runError } = await admin.from('feed_runs').upsert({source_name:'CISA Advisories',last_success_at:now,records_processed:rows.length,error_message:null});
    if (runError) throw runError;
    return respond({ok:true,records_processed:rows.length,last_success_at:now});
  } catch (error) {
    const message=error instanceof Error?error.message:'Unknown feed error';
    await admin.from('feed_runs').upsert({source_name:'CISA Advisories',error_message:message});
    return respond({error:message},502);
  }
});
