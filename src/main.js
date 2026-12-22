import { createClient } from '@supabase/supabase-js';
import './checker.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;
const app = document.getElementById('app');
const state = { user: null, result: null, history: [], checking: false, error: '', page: 'Check website' };
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
const date = value => value ? new Date(value).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' }) : 'Not available';
const age = days => days == null ? 'Not available' : days >= 365 ? `${Math.floor(days / 365)} years, ${Math.floor(days % 365 / 30)} months` : `${days} days`;

async function loadHistory() {
  if (!db || !state.user) return;
  const { data } = await db.from('website_checks').select('id, hostname, checked_at, assessment, result').order('checked_at', { ascending:false }).limit(30);
  state.history = data || [];
  render();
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
  if (!r) return `<div class="start-state"><div class="start-icon">${icon('search', 28)}</div><h3>Website முகவரியுடன் தொடங்குங்கள்</h3><p>மேலே website முகவரியை உள்ளிடுங்கள். நேரடி domain பதிவு மற்றும் DNS தகவல்கள் சரிபார்க்கப்படும்.</p></div>`;
  const official = r.tamil_nadu_scope === 'official_government_domain';
  return `<div class="result-body">
    <div class="result-hero"><div><span class="section-kicker">ANALYSIS RESULT</span><h2>${esc(r.hostname)}</h2><p>Checked ${date(r.checked_at)} · Registered domain ${esc(r.registered_domain)}</p></div><span class="verdict ${official && r.dns_resolves ? 'verified' : 'review'}">${icon(official && r.dns_resolves ? 'check' : 'info', 16)} ${esc(r.assessment)}</span></div>
    <div class="fact-grid"><div class="fact"><span>DOMAIN CREATED</span><strong>${date(r.registration_date)}</strong><small>${esc(age(r.domain_age_days))} old</small></div><div class="fact"><span>REGISTRAR</span><strong>${esc(r.registrar || 'Not available')}</strong><small>From public RDAP record</small></div><div class="fact"><span>DNS STATUS</span><strong>${r.dns_resolves ? 'Resolves' : 'No A record found'}</strong><small>${r.dns_ips?.length ? esc(r.dns_ips.join(', ')) : 'No public IPv4 address returned'}</small></div><div class="fact"><span>DOMAIN EXPIRES</span><strong>${date(r.expiration_date)}</strong><small>Registry information</small></div></div>
    <div class="evidence-header"><div><span class="section-kicker">EVIDENCE TRAIL</span><h3>இந்த முடிவுக்கான ஆதாரங்கள்</h3></div><span>3 CHECKS</span></div>
    <div class="evidence-list">${r.evidence.map(item => `<article class="evidence"><span class="evidence-icon ${esc(item.status)}">${icon(item.status === 'pass' ? 'check' : 'info', 17)}</span><div><strong>${esc(item.label)}</strong><p>${esc(item.detail)}</p><a href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">View source ${icon('external', 13)}</a></div><span class="evidence-status ${esc(item.status)}">${item.status === 'pass' ? 'Found' : item.status === 'warn' ? 'Review' : 'Unknown'}</span></article>`).join('')}</div>
    <div class="care-note">${icon('info', 18)}<p>${esc(r.note)} ${official ? 'The government domain pattern matches; this check does not inspect individual page content.' : 'For a private site, confirm its Tamil Nadu connection through a known official organisation page or direct contact.'}</p></div>
  </div>`;
}

function render() {
  const results = state.page === 'Check website';
  app.innerHTML = `<div class="shell"><aside class="sidebar"><div class="brand"><span class="brand-icon">${icon('shield', 22)}</span><div><strong>SENTINEL</strong><small>TAMIL NADU WEBSITE INTELLIGENCE</small></div></div><div class="nav-label">WORKSPACE</div><nav><button class="nav-item ${results ? 'active' : ''}" data-page="Check website">${icon('search', 18)} Website ஆய்வு</button><button class="nav-item ${!results ? 'active' : ''}" data-page="How it works">${icon('info', 18)} எப்படி இயங்குகிறது?</button></nav><div class="sidebar-bottom"><div class="scope-card"><span class="scope-dot"></span><strong>TAMIL NADU FOCUS</strong><p>Official Tamil Nadu government domains can be identified by their domain hierarchy. Other sites need independent affiliation proof.</p></div><div class="identity">${state.user ? `<span class="avatar">${esc(state.user.email?.slice(0, 2).toUpperCase())}</span><div><strong>Signed in</strong><small>${esc(state.user.email)}</small></div>` : `<span class="avatar">${icon('globe', 18)}</span><div><strong>பொது ஆய்வு</strong><small>உள்நுழைவு தேவையில்லை</small></div>`}</div></div></aside>
  <div class="main"><header class="topbar"><div class="crumb">Sentinel <span>/</span> ${results ? 'Website checker' : 'How it works'}</div><span class="top-scope"><span class="scope-dot"></span> TAMIL NADU SCOPE</span></header><main class="content">${results ? `<div class="page-title"><div><div class="eyebrow">DOMAIN ORIGIN INTELLIGENCE</div><h1>இந்த website நம்பகமானதா?</h1><p>உங்கள் தகவல் அல்லது பணத்தை வழங்கும் முன் domain பற்றிய ஆதாரங்களைச் சரிபாருங்கள்.</p></div><div class="title-mark">${icon('shield', 28)}</div></div><section class="checker-card"><div class="checker-heading"><span class="checker-step">01</span><div><h2>சரிபார்க்க வேண்டிய website-ஐ உள்ளிடுங்கள்</h2><p>முழு URL அல்லது domain பெயரை உள்ளிடலாம்.</p></div></div><form id="checkForm" class="check-form"><div class="url-input">${icon('globe', 20)}<input id="domainInput" type="text" placeholder="Example: www.tn.gov.in" required maxlength="250" autocomplete="url" aria-label="Website URL or domain" /></div><button type="submit" ${state.checking ? 'disabled' : ''}>${state.checking ? 'Checking…' : `சரிபார் ${icon('arrow', 18)}`}</button></form><div class="example-row"><span>உதாரணம்</span><button data-example="www.tn.gov.in">www.tn.gov.in ${icon('arrow', 13)}</button><span class="example-hint">அல்லது உங்கள் தமிழ்நாடு website-ஐ உள்ளிடுங்கள்</span></div>${state.error ? `<div class="error">${esc(state.error)}</div>` : ''}</section><section class="results-card">${resultView(state.result)}</section>${state.user && state.history.length ? `<section class="history-card"><div class="history-head"><div><span class="section-kicker">SAVED TO YOUR WORKSPACE</span><h2>Recent checks</h2></div>${icon('history', 20)}</div><div class="history-list">${state.history.map(item => `<button data-history="${esc(item.id)}"><span>${icon('globe', 16)} ${esc(item.hostname)}</span><small>${date(item.checked_at)}</small><b>${esc(item.assessment)}</b></button>`).join('')}</div></section>` : ''}` : `<div class="page-title"><div><div class="eyebrow">METHODOLOGY</div><h1>இந்த checker எப்படி வேலை செய்கிறது?</h1><p>ஒவ்வொரு முடிவிலும் ஆதாரமும் அதன் வரம்பும் தெளிவாகக் காட்டப்படும்.</p></div></div><div class="method-grid"><article><span>01</span>${icon('globe', 25)}<h2>Domain pattern</h2><p>A <code>tn.gov.in</code> subdomain is identified as part of the Tamil Nadu government domain hierarchy. A similar-looking name is not treated as official.</p></article><article><span>02</span>${icon('clock', 25)}<h2>Registration age</h2><p>The creation date, expiration date and registrar come from the domain's public RDAP registry record when available. Subdomains inherit the registered domain's age.</p></article><article><span>03</span>${icon('link', 25)}<h2>DNS records</h2><p>Public DNS shows whether the exact hostname currently resolves. It does not prove who operates the website or whether its content is safe.</p></article></div><div class="method-note"><h2>முடிவின் அர்த்தம் என்ன?</h2><p>“Official domain pattern verified” means the address matches <code>tn.gov.in</code> and resolves. Other domains remain “Ownership needs verification” until their Tamil Nadu connection is confirmed independently. This checker does not certify a business, scan for malware, or inspect TLS certificates.</p><button class="back-button" data-page="Check website">Website-ஐ சரிபார் ${icon('arrow', 16)}</button></div>`}<footer>Sentinel · Tamil Nadu website intelligence · Evidence first</footer></main></div></div>`;
  document.querySelectorAll('[data-page]').forEach(button => button.onclick = () => { state.page = button.dataset.page; render(); });
  document.querySelectorAll('[data-example]').forEach(button => button.onclick = () => { document.getElementById('domainInput').value = button.dataset.example; document.getElementById('checkForm').requestSubmit(); });
  document.querySelectorAll('[data-history]').forEach(button => button.onclick = () => { state.result = state.history.find(item => item.id === button.dataset.history)?.result || null; render(); });
  document.getElementById('checkForm')?.addEventListener('submit', checkWebsite);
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

if (db) {
  db.auth.onAuthStateChange((_event, session) => { state.user = session?.user || null; if (state.user) loadHistory(); else render(); });
  db.auth.getSession().then(({ data }) => { state.user = data.session?.user || null; render(); if (state.user) loadHistory(); });
} else render();
