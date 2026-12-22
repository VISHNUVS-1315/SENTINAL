import { createClient } from '@supabase/supabase-js';
import './checker.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;
const app = document.getElementById('app');
const state = { user: null, result: null, history: [], sites: [], scan: null, incidents: [], selectedIncident: null, incidentBusy: false, scanBusy: false, siteFilter: 'All', checking: false, error: '', page: sessionStorage.getItem('sentinelReturnView') === 'PS1 Investigation' ? 'PS1 Investigation' : 'Auto Search' };
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
const date = value => value ? new Date(value).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' }) : 'Not available';
const age = days => days == null ? 'Not available' : days >= 365 ? `${Math.floor(days / 365)} years, ${Math.floor(days % 365 / 30)} months` : `${days} days`;

async function loadHistory() {
  if (!db || !state.user) return;
  const { data } = await db.from('website_checks').select('id, hostname, checked_at, assessment, result').order('checked_at', { ascending:false }).limit(30);
  state.history = data || [];
  render();
}

async function loadIncidents() {
  if (!db || !state.user) return;
  const { data, error } = await db.from('fraud_incidents').select('*').order('created_at', { ascending:false }).limit(100);
  if (error) state.error = error.message;
  state.incidents = data || [];
  if (!state.selectedIncident && state.incidents.length) state.selectedIncident = state.incidents[0].id;
  render();
}

function extractIndicators(text) {
  const unique = values => [...new Set(values)].slice(0, 30);
  return {
    urls: unique(text.match(/https?:\/\/[^\s<>"']+/gi) || []),
    emails: unique(text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi) || []),
    phones: unique((text.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g) || []).map(value => value.replace(/[^\d+]/g, ''))),
    possible_upi_ids: unique(text.match(/[a-z0-9._-]+@(?:upi|ybl|paytm|okaxis|oksbi|okicici|apl|ibl|axl)\b/gi) || []),
  };
}

function incidentPage() {
  if (!state.user) return `<div class="page-title"><div><div class="eyebrow">PS1 · FRAUD INVESTIGATION</div><h1>Incident workspace</h1><p>Record a fraud incident and gather evidence from the details you provide.</p></div></div><section class="incident-login"><div class="login-icon">${icon('shield', 30)}</div><h2>Sign in to protect case details</h2><p>Incident narratives, contact details and transaction references are private. Enter your work email to receive a one-time sign-in link.</p><form id="incidentLogin"><input name="email" type="email" required placeholder="Work email address" autocomplete="email"/><button type="submit">Send sign-in link ${icon('arrow', 16)}</button></form><span id="loginMessage"></span></section>`;
  const chosen = state.incidents.find(item => item.id === state.selectedIncident) || state.incidents[0];
  const indicators = chosen?.indicators || {};
  const report = chosen?.domain_report;
  return `<div class="page-title"><div><div class="eyebrow">PS1 · FRAUD INVESTIGATION</div><h1>Incident workspace</h1><p>Secure case intake, extracted indicators and sourced website evidence.</p></div><div class="title-mark">${icon('shield', 28)}</div></div>${state.error ? `<div class="error">${esc(state.error)}</div>` : ''}<div class="incident-layout"><section class="incident-card"><div class="incident-section-head"><span class="section-kicker">NEW REPORT</span><h2>Record what happened</h2><p>Enter facts you know. Leave anything uncertain blank.</p></div><form id="incidentForm"><label>Incident title<input name="title" required minlength="3" maxlength="160" placeholder="For example: Fake shopping website payment"/></label><label>What happened?<textarea name="description" required minlength="20" maxlength="10000" rows="6" placeholder="Describe the sequence of events, messages, links and any evidence you have."></textarea></label><div class="incident-two"><label>Date of incident<input name="occurred_at" type="date"/></label><label>Loss amount (INR)<input name="loss_amount_inr" type="number" min="0" step="0.01" placeholder="Optional"/></label></div><label>Website URL or domain<input name="website" placeholder="Optional: suspicious-website.com" maxlength="250"/></label><div class="incident-two"><label>Contact or phone used<input name="contact_details" placeholder="Optional" maxlength="500"/></label><label>Transaction / payment reference<input name="payment_reference" placeholder="Optional" maxlength="500"/></label></div><label>Police case number, if already filed<input name="police_case_number" placeholder="Optional · user-provided, not verified" maxlength="120"/></label><div class="form-note">${icon('info', 16)} Only the website domain is sent to public RDAP and DNS services. Other details stay in your private case record.</div><button class="save-incident" type="submit" ${state.incidentBusy ? 'disabled' : ''}>${state.incidentBusy ? 'Gathering evidence…' : `Save and analyse incident ${icon('arrow', 16)}`}</button></form></section><div class="incident-right"><section class="incident-card"><div class="incident-section-head"><span class="section-kicker">YOUR WORKSPACE</span><h2>Saved incidents <span class="count-pill">${state.incidents.length}</span></h2></div><div class="incident-list">${state.incidents.length ? state.incidents.map(item => `<button data-incident="${esc(item.id)}" class="${chosen?.id === item.id ? 'active' : ''}"><span><strong>${esc(item.title)}</strong><small>${date(item.created_at)} · ${esc(item.status)}</small></span>${icon('arrow', 15)}</button>`).join('') : '<div class="no-sites">No incidents recorded yet.</div>'}</div></section>${chosen ? `<section class="incident-card case-report"><div class="incident-section-head"><span class="section-kicker">ANALYST REVIEW</span><h2>${esc(chosen.title)}</h2><p>Created ${date(chosen.created_at)}</p></div><div class="case-status"><label>Status<select id="incidentStatus"><option ${chosen.status==='Open'?'selected':''}>Open</option><option ${chosen.status==='Investigating'?'selected':''}>Investigating</option><option ${chosen.status==='Escalated'?'selected':''}>Escalated</option><option ${chosen.status==='Closed'?'selected':''}>Closed</option></select></label><button id="exportIncident">Export report</button></div><div class="case-narrative"><span>INCIDENT SUMMARY</span><p>${esc(chosen.description)}</p></div><div class="case-facts"><div><span>OCCURRED</span><strong>${date(chosen.occurred_at)}</strong></div><div><span>LOSS</span><strong>${chosen.loss_amount_inr != null ? `₹${Number(chosen.loss_amount_inr).toLocaleString('en-IN')}` : 'Not provided'}</strong></div><div><span>POLICE CASE</span><strong>${esc(chosen.police_case_number || 'Not provided')}</strong></div><div><span>CONTACT</span><strong>${esc(chosen.contact_details || 'Not provided')}</strong></div><div><span>PAYMENT REFERENCE</span><strong>${esc(chosen.payment_reference || 'Not provided')}</strong></div><div><span>REPORTED WEBSITE</span><strong>${esc(chosen.website_url || 'Not provided')}</strong></div></div><div class="case-narrative"><span>EXTRACTED INDICATORS</span><div class="indicator-chips">${Object.entries(indicators).flatMap(([type, values]) => (values || []).map(value => `<span title="${esc(type)}">${esc(value)}</span>`)).join('') || '<p>None found in the narrative.</p>'}</div></div><div class="case-narrative"><span>WEBSITE EVIDENCE</span>${report ? `<p><strong>${esc(report.hostname)}</strong> · ${esc(report.assessment)}</p><p>Registered: ${date(report.registration_date)} · DNS: ${report.dns_resolves ? 'Resolves' : 'Needs review'}</p><a href="https://rdap.org/domain/${encodeURIComponent(report.registered_domain)}" target="_blank" rel="noopener noreferrer">Open RDAP source ${icon('external', 14)}</a>` : '<p>No website was provided or the public lookup was unavailable.</p>'}</div><div class="case-caveat">Contact, payment and police case details above were entered by an analyst. They have not been independently verified. No police complaint database is connected.</div></section>` : ''}</div></div>`;
}

function icon(name, size = 20) {
  const paths = {
    shield:'<path d="M12 2 3.5 5.5v6c0 5.1 3.4 8.6 8.5 10.5 5.1-1.9 8.5-5.4 8.5-10.5v-6L12 2Z"/><path d="m8.5 12 2.3 2.3 4.7-4.7"/>',
    search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
    globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.5 4.5 5.5 4.5 9s-1.5 6.5-4.5 9c-3-2.5-4.5-5.5-4.5-9S9 5.5 12 3Z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    link:'<path d="M10 13a5 5 0 0 0 7.1 0l2-2A5 5 0 0 0 12 4l-1.5 1.5M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20l1.5-1.5"/>',
    arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
    external:'<path d="M14 4h6v6M20 4l-9 9M20 13v7H4V4h7"/>',
    history:'<path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    check:'<path d="m4 12 5 5L20 6"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

function resultView(r) {
  if (!r) return `<div class="start-state"><div class="start-icon">${icon('search', 28)}</div><h3>Start with a website address</h3><p>Enter a website address above. Live registration and DNS data will be checked.</p></div>`;
  const official = r.tamil_nadu_scope === 'official_government_domain';
  return `<div class="result-body">
    <div class="result-hero"><div><span class="section-kicker">ANALYSIS RESULT</span><h2>${esc(r.hostname)}</h2><p>Checked ${date(r.checked_at)} · Registered domain ${esc(r.registered_domain)}</p></div><span class="verdict ${official && r.dns_resolves ? 'verified' : 'review'}">${icon(official && r.dns_resolves ? 'check' : 'info', 16)} ${esc(r.assessment)}</span></div>
    <div class="fact-grid"><div class="fact"><span>DOMAIN CREATED</span><strong>${date(r.registration_date)}</strong><small>${esc(age(r.domain_age_days))} old</small></div><div class="fact"><span>REGISTRAR</span><strong>${esc(r.registrar || 'Not available')}</strong><small>From public RDAP record</small></div><div class="fact"><span>DNS STATUS</span><strong>${r.dns_resolves ? 'Resolves' : 'No A record found'}</strong><small>${r.dns_ips?.length ? esc(r.dns_ips.join(', ')) : 'No public IPv4 address returned'}</small></div><div class="fact"><span>DOMAIN EXPIRES</span><strong>${date(r.expiration_date)}</strong><small>Registry information</small></div></div>
    <div class="evidence-header"><div><span class="section-kicker">EVIDENCE TRAIL</span><h3>Evidence behind this result</h3></div><span>3 CHECKS</span></div>
    <div class="evidence-list">${r.evidence.map(item => `<article class="evidence"><span class="evidence-icon ${esc(item.status)}">${icon(item.status === 'pass' ? 'check' : 'info', 17)}</span><div><strong>${esc(item.label)}</strong><p>${esc(item.detail)}</p><a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">View source ${icon('external', 13)}</a></div><span class="evidence-status ${esc(item.status)}">${item.status === 'pass' ? 'Found' : item.status === 'warn' ? 'Review' : 'Unknown'}</span></article>`).join('')}</div>
    <div class="care-note">${icon('info', 18)}<p>${esc(r.note)} ${official ? 'The government domain pattern matches; this check does not inspect individual page content.' : 'For a private site, confirm its Tamil Nadu connection through a known official organisation page or direct contact.'}</p></div>
  </div>`;
}

function autoPage() {
  const recent = state.sites.filter(site => site.domain_age_days != null && site.domain_age_days <= 180);
  const review = state.sites.filter(site => !site.dns_resolves || !site.registration_date);
  const shown = state.siteFilter === 'Recent' ? recent : state.siteFilter === 'Review' ? review : state.sites;
  return `<div class="page-title"><div><div class="eyebrow">TAMIL NADU DIGITAL INTELLIGENCE</div><h1>Auto Search</h1><p>Automatically review websites published in the official NIC Tamil Nadu directory.</p></div><div class="title-mark">${icon('shield', 28)}</div></div>
    <section class="auto-hero"><div><span class="section-kicker">SOURCE-BASED MONITORING</span><h2>Website intelligence, made clear.</h2><p>Sentinel discovers listed websites, checks domain registration and DNS, then highlights records needing a closer look. Every site links back to its official directory source.</p><div class="auto-actions"><button id="autoScanButton" ${state.scanBusy ? 'disabled' : ''}>${state.scanBusy ? 'Scanning…' : `Run Auto Search ${icon('arrow', 17)}`}</button><span>Last successful scan: ${state.scan?.last_success_at ? date(state.scan.last_success_at) : 'Not yet run'}</span></div></div><div class="orbit-graphic"><span class="orbit-center">${icon('shield', 32)}</span><i></i><i></i><i></i></div></section>
    ${state.error ? `<div class="error">${esc(state.error)}</div>` : ''}
    <div class="stat-grid"><article><span>WEBSITES DISCOVERED</span><strong>${state.sites.length}</strong><small>NIC Tamil Nadu directory</small></article><article><span>RECENTLY REGISTERED</span><strong>${recent.length}</strong><small>Within the last 180 days</small></article><article><span>NEEDS REVIEW</span><strong>${review.length}</strong><small>Missing DNS or registration data</small></article><article><span>PUBLIC CASE RECORDS</span><strong>—</strong><small>No authorized case feed connected</small></article></div>
    <section class="sites-panel"><div class="sites-head"><div><span class="section-kicker">DISCOVERED FROM OFFICIAL SOURCE</span><h2>Website inventory</h2><p>Registration age belongs to the registered domain; a subdomain may have been created later.</p></div><a href="https://tn.nic.in/publication/list-of-websites/" target="_blank" rel="noopener noreferrer">View NIC directory ${icon('external', 14)}</a></div><div class="site-filters">${['All','Recent','Review'].map(filter => `<button class="${state.siteFilter === filter ? 'selected' : ''}" data-site-filter="${filter}">${filter} <span>${filter === 'All' ? state.sites.length : filter === 'Recent' ? recent.length : review.length}</span></button>`).join('')}</div><div class="site-table"><div class="site-table-head"><span>WEBSITE</span><span>REGISTERED DOMAIN AGE</span><span>DNS</span><span></span></div>${shown.length ? shown.map(site => `<div class="site-row"><div><strong>${esc(site.site_name)}</strong><small>${esc(site.hostname)}</small></div><div><strong>${esc(age(site.domain_age_days))}</strong><small>${date(site.registration_date)}</small></div><span class="dns-badge ${site.dns_resolves ? 'up' : 'down'}">${site.dns_resolves ? 'Resolves' : 'Review'}</span><button data-inspect="${esc(site.hostname)}">Inspect ${icon('arrow', 14)}</button></div>`).join('') : `<div class="no-sites">${state.sites.length ? 'No websites match this filter.' : 'Starting the first public-source scan…'}</div>`}</div></section>
    <section class="data-note"><div>${icon('info', 20)}</div><div><h3>What Auto Search can verify</h3><p>These are websites from an <a href="https://tn.nic.in/publication/list-of-websites/" target="_blank" rel="noopener noreferrer">official NIC directory</a>. A recent domain, missing DNS record, or complaint report is a lead for an analyst—not proof of fraud. Police complaints and case numbers are not shown until an authorized records source is connected. This inventory is not a census of every Tamil Nadu website.</p></div></section>`;
}

async function loadDirectory({ refresh = true } = {}) {
  if (!db) return;
  state.scanBusy = refresh; render();
  if (refresh) {
    const { data, error } = await db.functions.invoke('auto-scan-tn', { body: {} });
    if (error || data?.error) state.error = data?.error || error.message;
  }
  const [sites, scan] = await Promise.all([
    db.from('directory_sites').select('*').order('site_name').limit(100),
    db.from('directory_scan_runs').select('*').eq('id', 1).maybeSingle(),
  ]);
  state.sites = sites.data || [];
  state.scan = scan.data || null;
  state.scanBusy = false; render();
}

function render() {
  const results = state.page === 'Check website';
  app.innerHTML = `<div class="shell"><aside class="sidebar"><div class="brand"><span class="brand-icon">${icon('shield', 22)}</span><div><strong>SENTINEL</strong><small>TAMIL NADU WEBSITE INTELLIGENCE</small></div></div><div class="nav-label">WORKSPACE</div><nav><button class="nav-item ${state.page === 'PS1 Investigation' ? 'active' : ''}" data-page="PS1 Investigation">${icon('shield', 18)} PS1 Investigation</button><button class="nav-item ${state.page === 'Auto Search' ? 'active' : ''}" data-page="Auto Search">${icon('globe', 18)} Auto Search</button><button class="nav-item ${results ? 'active' : ''}" data-page="Check website">${icon('search', 18)} Website checker</button><button class="nav-item ${state.page === 'How it works' ? 'active' : ''}" data-page="How it works">${icon('info', 18)} How it works</button></nav><div class="sidebar-bottom"><div class="scope-card"><span class="scope-dot"></span><strong>TAMIL NADU FOCUS</strong><p>Official Tamil Nadu government domains can be identified by their domain hierarchy. Other sites need independent affiliation proof.</p></div><div class="identity">${state.user ? `<span class="avatar">${esc(state.user.email?.slice(0, 2).toUpperCase())}</span><div><strong>Signed in</strong><small>${esc(state.user.email)}</small></div>` : `<span class="avatar">${icon('globe', 18)}</span><div><strong>Public checker</strong><small>No account needed</small></div>`}</div></div></aside>
  <div class="main"><header class="topbar"><div class="crumb">Sentinel <span>/</span> ${state.page}</div><span class="top-scope"><span class="scope-dot"></span> TAMIL NADU SCOPE</span></header><main class="content">${state.page === 'PS1 Investigation' ? incidentPage() : state.page === 'Auto Search' ? autoPage() : results ? `<div class="page-title"><div><div class="eyebrow">DOMAIN ORIGIN INTELLIGENCE</div><h1>Is this website trustworthy?</h1><p>Review the domain evidence before sharing information or making a payment.</p></div><div class="title-mark">${icon('shield', 28)}</div></div><section class="checker-card"><div class="checker-heading"><span class="checker-step">01</span><div><h2>Enter a website to investigate</h2><p>Paste the full URL or type a domain name.</p></div></div><form id="checkForm" class="check-form"><div class="url-input">${icon('globe', 20)}<input id="domainInput" type="text" placeholder="Example: www.tn.gov.in" required maxlength="250" autocomplete="url" aria-label="Website URL or domain" /></div><button type="submit" ${state.checking ? 'disabled' : ''}>${state.checking ? 'Checking…' : `Check website ${icon('arrow', 18)}`}</button></form><div class="example-row"><span>TRY AN EXAMPLE</span><button data-example="www.tn.gov.in">www.tn.gov.in ${icon('arrow', 13)}</button><span class="example-hint">or enter a website you want to review</span></div>${state.error ? `<div class="error">${esc(state.error)}</div>` : ''}</section><section class="results-card">${resultView(state.result)}</section>${state.user && state.history.length ? `<section class="history-card"><div class="history-head"><div><span class="section-kicker">SAVED TO YOUR WORKSPACE</span><h2>Recent checks</h2></div>${icon('history', 20)}</div><div class="history-list">${state.history.map(item => `<button data-history="${esc(item.id)}"><span>${icon('globe', 16)} ${esc(item.hostname)}</span><small>${date(item.checked_at)}</small><b>${esc(item.assessment)}</b></button>`).join('')}</div></section>` : ''}` : `<div class="page-title"><div><div class="eyebrow">METHODOLOGY</div><h1>How the checker works</h1><p>Auto Search reads the NIC Tamil Nadu directory, then checks public registration and DNS data for each listed website.</p></div></div><div class="method-grid"><article><span>01</span>${icon('globe', 25)}<h2>Domain pattern</h2><p>A <code>tn.gov.in</code> subdomain is identified as part of the Tamil Nadu government domain hierarchy. A similar-looking name is not treated as official.</p></article><article><span>02</span>${icon('clock', 25)}<h2>Registration age</h2><p>The creation date, expiration date and registrar come from the domain's public RDAP registry record when available. Subdomains inherit the registered domain's age.</p></article><article><span>03</span>${icon('link', 25)}<h2>DNS records</h2><p>Public DNS shows whether the exact hostname currently resolves. It does not prove who operates the website or whether its content is safe.</p></article></div><div class="method-note"><h2>What the verdict means</h2><p>Auto Search refreshes the NIC directory at most once every six hours. A manually entered website is checked against RDAP and DNS. “Official domain pattern verified” means the address matches <code>tn.gov.in</code> and resolves. Other domains remain “Ownership needs verification.” Complaint counts, case records, malware scans, and TLS certificate checks require additional authorized sources and are not currently performed.</p><button class="back-button" data-page="Check website">Check website ${icon('arrow', 16)}</button></div>`}<footer>Sentinel · Tamil Nadu website intelligence · Evidence first</footer></main></div></div>`;
  document.getElementById('autoScanButton')?.addEventListener('click', () => { state.error=''; loadDirectory({refresh:true}); });
  document.querySelectorAll('[data-site-filter]').forEach(button => button.onclick = () => { state.siteFilter=button.dataset.siteFilter; render(); });
  document.querySelectorAll('[data-inspect]').forEach(button => button.onclick = () => { state.page='Check website'; render(); document.getElementById('domainInput').value=button.dataset.inspect; document.getElementById('checkForm').requestSubmit(); });
  document.querySelectorAll('[data-page]').forEach(button => button.onclick = () => { state.page = button.dataset.page; render(); });
  document.querySelectorAll('[data-example]').forEach(button => button.onclick = () => { document.getElementById('domainInput').value = button.dataset.example; document.getElementById('checkForm').requestSubmit(); });
  document.querySelectorAll('[data-history]').forEach(button => button.onclick = () => { state.result = state.history.find(item => item.id === button.dataset.history)?.result || null; render(); });
  document.getElementById('checkForm')?.addEventListener('submit', checkWebsite);
  document.getElementById('incidentLogin')?.addEventListener('submit', signInForCases);
  document.getElementById('incidentForm')?.addEventListener('submit', saveIncident);
  document.querySelectorAll('[data-incident]').forEach(button => button.onclick = () => { state.selectedIncident = button.dataset.incident; render(); });
  document.getElementById('incidentStatus')?.addEventListener('change', changeIncidentStatus);
  document.getElementById('exportIncident')?.addEventListener('click', exportIncident);
}

async function checkWebsite(event) {
  event.preventDefault();
  if (!db) { state.error = 'Backend configuration is missing.'; render(); return; }
  const input = document.getElementById('domainInput').value.trim();
  state.checking = true; state.error = ''; render();
  document.getElementById('domainInput').value = input;
  const { data, error } = await db.functions.invoke('check-website', { body: { url: input } });
  state.checking = false;
  if (error || data?.error) { state.error = data?.error || error.message; render(); return; }
  state.result = data;
  render();
  if (state.user) {
    await db.from('website_checks').insert({ owner_id: state.user.id, hostname: data.hostname, assessment: data.assessment, result: data });
    loadHistory();
  }
}

async function signInForCases(event) {
  event.preventDefault();
  const email = new FormData(event.currentTarget).get('email');
  const message = document.getElementById('loginMessage');
  message.textContent = 'Sending sign-in link…';
  sessionStorage.setItem('sentinelReturnView', 'PS1 Investigation');
  const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
  message.textContent = error ? error.message : 'Check your email for the sign-in link.';
}

async function saveIncident(event) {
  event.preventDefault();
  const values = new FormData(event.currentTarget);
  const description = String(values.get('description') || '').trim();
  const rawWebsite = String(values.get('website') || '').trim();
  let domain = null;
  if (rawWebsite) {
    try { domain = new URL(/^https?:\/\//i.test(rawWebsite) ? rawWebsite : `https://${rawWebsite}`).hostname.toLowerCase(); }
    catch { state.error = 'Enter a valid website URL or leave the field blank.'; render(); return; }
  }
  state.incidentBusy = true; state.error = '';
  const submit = event.currentTarget.querySelector('[type=submit]');
  submit.disabled = true; submit.textContent = 'Gathering evidence…';
  let domainReport = null;
  if (domain) {
    const { data } = await db.functions.invoke('check-website', { body: { url: domain } });
    if (data && !data.error) domainReport = data;
  }
  const payload = {
    owner_id: state.user.id,
    title: String(values.get('title') || '').trim(),
    description,
    occurred_at: values.get('occurred_at') || null,
    loss_amount_inr: values.get('loss_amount_inr') ? Number(values.get('loss_amount_inr')) : null,
    website_domain: domain,
    website_url: rawWebsite || null,
    contact_details: String(values.get('contact_details') || '').trim() || null,
    payment_reference: String(values.get('payment_reference') || '').trim() || null,
    police_case_number: String(values.get('police_case_number') || '').trim() || null,
    indicators: extractIndicators(description),
    domain_report: domainReport,
  };
  const { data, error } = await db.from('fraud_incidents').insert(payload).select('id').single();
  state.incidentBusy = false;
  if (error) { state.error = error.message; render(); return; }
  state.selectedIncident = data.id;
  await loadIncidents();
}

async function changeIncidentStatus(event) {
  const item = state.incidents.find(value => value.id === state.selectedIncident);
  if (!item) return;
  const { error } = await db.from('fraud_incidents').update({ status: event.target.value }).eq('id', item.id);
  if (error) { state.error = error.message; render(); return; }
  await loadIncidents();
}

function exportIncident() {
  const item = state.incidents.find(value => value.id === state.selectedIncident);
  if (!item) return;
  const blob = new Blob([JSON.stringify({ exported_at:new Date().toISOString(), incident:item, caveat:'User-provided details are not independently verified. No police complaint database is connected.' }, null, 2)], { type:'application/json' });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = downloadUrl; link.download = `sentinel-incident-${item.id}.json`; link.click();
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}

function initParticles() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'particle-field';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const context = canvas.getContext('2d');
  const points = Array.from({ length: 75 }, () => ({ x: Math.random(), y: Math.random(), radius: Math.random() * 1.5 + 0.4, speed: Math.random() * 0.00005 + 0.00001 }));
  let width = 0, height = 0, mouseX = 0, mouseY = 0, frame = 0;
  const resize = () => { const scale = Math.min(window.devicePixelRatio || 1, 2); width = window.innerWidth; height = window.innerHeight; canvas.width = width * scale; canvas.height = height * scale; context.setTransform(scale, 0, 0, scale, 0, 0); };
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', event => { mouseX = (event.clientX / width - 0.5) * 32; mouseY = (event.clientY / height - 0.5) * 32; });
  resize();
  const draw = () => {
    frame++;
    if (!document.hidden) {
      context.clearRect(0, 0, width, height);
      for (const point of points) {
        const x = point.x * width + mouseX * (0.5 + point.radius / 2);
        const y = ((point.y + frame * point.speed) % 1) * height + mouseY * (0.5 + point.radius / 2);
        context.beginPath(); context.arc(x, y, point.radius, 0, Math.PI * 2);
        context.fillStyle = `rgba(142, 166, 255, ${0.2 + point.radius * 0.12})`;
        context.fill();
      }
    }
    requestAnimationFrame(draw);
  };
  draw();
}

if (db) {
  db.auth.onAuthStateChange((_event, session) => { state.user = session?.user || null; if (state.user) { loadHistory(); loadIncidents(); } else render(); });
  db.auth.getSession().then(({ data }) => { state.user = data.session?.user || null; render(); if (state.user) { loadHistory(); loadIncidents(); } loadDirectory({refresh:true}); });
} else render();
initParticles();
