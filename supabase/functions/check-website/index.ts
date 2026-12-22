const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });
const fetchJson = async (url: string) => {
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  if (request.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  let input: unknown;
  try { input = (await request.json()).url; } catch { return reply({ error: 'Enter a website URL or domain.' }, 400); }
  if (typeof input !== 'string' || input.length > 250) return reply({ error: 'Enter a valid domain (maximum 250 characters).' }, 400);

  let parsed: URL;
  try { parsed = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`); }
  catch { return reply({ error: 'Enter a valid website URL or domain.' }, 400); }
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password || parsed.port || parsed.hostname.length > 253 || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(parsed.hostname)) {
    return reply({ error: 'Only public website domains are supported.' }, 400);
  }
  const hostname = parsed.hostname.toLowerCase();
  if (hostname.split('.').some(label => label.length > 63 || label.startsWith('-') || label.endsWith('-'))) return reply({ error: 'Invalid domain.' }, 400);
  if (/(^|\.)(localhost|local|internal|test|example|invalid)$/.test(hostname)) return reply({ error: 'Only public website domains are supported.' }, 400);

  // .gov.in is registered beneath gov.in; the requested host may be a subdomain.
  const parts = hostname.split('.');
  const indianSecondLevel = ['gov.in', 'co.in', 'org.in', 'net.in', 'ac.in', 'edu.in', 'nic.in'];
  const registeredDomain = indianSecondLevel.some(suffix => hostname.endsWith(`.${suffix}`)) && parts.length > 2 ? parts.slice(-3).join('.') : parts.slice(-2).join('.');
  const officialTnDomain = hostname === 'tn.gov.in' || hostname.endsWith('.tn.gov.in');
  const checkedAt = new Date().toISOString();
  const rdapUrl = `https://rdap.org/domain/${encodeURIComponent(registeredDomain)}`;
  const dnsUrl = `https://dns.google/resolve?name=${encodeURIComponent(hostname)}&type=A`;
  const [rdapResult, dnsResult] = await Promise.allSettled([fetchJson(rdapUrl), fetchJson(dnsUrl)]);
  const rdap = rdapResult.status === 'fulfilled' ? rdapResult.value : null;
  const dns = dnsResult.status === 'fulfilled' ? dnsResult.value : null;
  const events = Array.isArray(rdap?.events) ? rdap.events : [];
  const registrationDate = events.find((event: { eventAction: string }) => event.eventAction === 'registration')?.eventDate || null;
  const expirationDate = events.find((event: { eventAction: string }) => event.eventAction === 'expiration')?.eventDate || null;
  const domainAgeDays = registrationDate ? Math.max(0, Math.floor((Date.now() - Date.parse(registrationDate)) / 86400000)) : null;
  const registrar = Array.isArray(rdap?.entities) ? rdap.entities.find((entity: { roles?: string[] }) => entity.roles?.includes('registrar')) : null;
  const registrarName = registrar?.vcardArray?.[1]?.find((field: unknown[]) => field[0] === 'fn')?.[3] || null;
  const ips = Array.isArray(dns?.Answer) ? dns.Answer.filter((answer: { type: number }) => answer.type === 1).map((answer: { data: string }) => answer.data).slice(0, 4) : [];
  const dnsResolves = dns?.Status === 0 && ips.length > 0;
  const evidence = [
    { label: 'Tamil Nadu government domain', status: officialTnDomain ? 'pass' : 'unknown', detail: officialTnDomain ? 'Matches the tn.gov.in government domain hierarchy.' : 'Tamil Nadu affiliation cannot be verified from this domain alone.', source: 'https://www.tn.gov.in/' },
    { label: 'Domain registration', status: registrationDate ? 'pass' : 'unknown', detail: registrationDate ? `Registered ${registrationDate.slice(0, 10)}.` : 'Registration date was not available from RDAP.', source: rdapUrl },
    { label: 'DNS resolution', status: dnsResolves ? 'pass' : 'warn', detail: dnsResolves ? `Current A records: ${ips.join(', ')}` : 'No public IPv4 record was returned.', source: dnsUrl },
  ];
  return reply({ hostname, registered_domain: registeredDomain, checked_at: checkedAt, tamil_nadu_scope: officialTnDomain ? 'official_government_domain' : 'unverified', registration_date: registrationDate, expiration_date: expirationDate, domain_age_days: domainAgeDays, registrar: registrarName, dns_ips: ips, dns_resolves: dnsResolves, evidence, assessment: officialTnDomain && dnsResolves ? 'Official domain pattern verified' : dnsResolves ? 'Ownership needs verification' : 'Review required', note: 'Domain age, DNS, and a government-style address do not prove that website content is safe. Verify the exact URL and organisation before sharing personal information.' });
});
