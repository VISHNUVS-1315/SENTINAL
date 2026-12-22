import { createClient } from '@supabase/supabase-js';
import './style.css';
import './connected.css';
import './polish.css';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const app = document.getElementById('app');
const state = { user: null, signals: [], cases: [], feed: null, advisoryFeed: null, selected: null, view: 'Overview', filter: 'All', sourceFilter: 'All sources', query: '', loading: false, error: '' };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const icons = {
  overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  signals:'<path d="M3 12h3l3-7 5 14 3-7h4"/>', cases:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 5V3h8v2M3 10h18"/>',
  graph:'<circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="m7 11 10-5M7 13l10 5"/>',
  reports:'<path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 13h8M8 17h8"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', download:'<path d="M12 3v12m-4-4 4 4 4-4M4 17v3h16v-3"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', refresh:'<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>', close:'<path d="M5 5l14 14M19 5 5 19"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>', arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>', external:'<path d="M14 4h6v6M20 4l-9 9M20 13v7H4V4h7"/>'
};
const icon = (name, size=18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const date = (v) => v ? new Date(v).toLocaleString('en-IN', { dateStyle:'medium', timeStyle:'short' }) : 'Never';
const selectedSignal = () => state.signals.find(s => s.id === state.selected) || state.signals[0];
const toast = (message) => { const e=document.getElementById('toast'); if (!e) return; e.textContent=message; e.classList.add('visible'); clearTimeout(window.toastTimer); window.toastTimer=setTimeout(()=>e.classList.remove('visible'),3500); };

function renderAccess() {
  if (!db) {
    app.innerHTML = `<main class="access-screen"><div class="access-card"><div class="access-logo">⬡ SENTINEL</div><h1>Workspace setup needed</h1><p>Supabase project URL and publishable key have not been configured for this deployment.</p><p class="access-help">Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in the Render build environment, then deploy again.</p></div></main>`;
    return;
  }
  app.innerHTML = `<main class="access-screen"><form class="access-card" id="loginForm"><div class="access-logo">⬡ SENTINEL</div><div class="mini-label">SECURE INTELLIGENCE WORKSPACE</div><h1>Sign in to Sentinel</h1><p>Enter your work email. We’ll send a one-time sign-in link.</p><label>Email address<input type="email" name="email" placeholder="analyst@example.com" required autocomplete="email" /></label><button class="button primary" type="submit">Send sign-in link ${icon('arrow',16)}</button><div class="access-message" id="accessMessage"></div></form></main>`;
  document.getElementById('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const email = new FormData(e.currentTarget).get('email');
    const message = document.getElementById('accessMessage');
    message.textContent = 'Sending sign-in link…';
    const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    message.textContent = error ? error.message : 'Check your email for the sign-in link.';
  };
}

async function loadData({ refreshFeed=false }={}) {
  if (!db || !state.user) return;
  state.loading = true; state.error = ''; render();
  let syncError = '';
  try {
    if (refreshFeed) {
      const results = await Promise.allSettled([
        db.functions.invoke('sync-kev', { body: {} }),
        db.functions.invoke('sync-advisories', { body: {} }),
      ]);
      syncError = results.map((result, i) => result.status==='rejected' ? `${i?'Advisories':'KEV'}: ${result.reason}` : result.value.error ? `${i?'Advisories':'KEV'}: ${result.value.error.message}` : '').filter(Boolean).join('; ');
    }
    const [signalsResult, casesResult, feedResult] = await Promise.all([
      db.from('signals').select('*').order('published_at', { ascending:false }).limit(150),
      db.from('cases').select('*').order('created_at', { ascending:false }).limit(200),
      db.from('feed_runs').select('*').in('source_name',['CISA KEV','CISA Advisories']),
    ]);
    for (const result of [signalsResult,casesResult,feedResult]) if (result.error) throw result.error;
    state.signals = signalsResult.data || [];
    state.cases = casesResult.data || [];
    state.feed = feedResult.data?.find(f=>f.source_name==='CISA KEV') || null;
    state.advisoryFeed = feedResult.data?.find(f=>f.source_name==='CISA Advisories') || null;
    if (!state.selected || !state.signals.some(s=>s.id===state.selected)) state.selected=state.signals[0]?.id || null;
  } catch (e) { state.error=e.message || String(e); }
  if (!state.error) state.error = syncError;
  state.loading=false; render();
}

function metric(label, value, detail, glyph, color) { return `<article class="metric"><div class="metric-top"><span>${label}</span><span class="metric-icon" style="color:${color}">${icon(glyph,19)}</span></div><strong>${esc(value)}</strong><div class="metric-bottom"><small>${esc(detail)}</small></div></article>`; }
function signalRow(s) { return `<button class="signal-row ${state.selected===s.id?'row-selected':''}" data-signal="${esc(s.id)}"><span class="severity-line ${s.severity.toLowerCase()}"></span><span class="signal-main"><span class="signal-title">${esc(s.title)}</span><span class="signal-sub"><span>${esc(s.id)}</span><i>·</i><span>${esc(s.vendor || s.source_name)}</span><i>·</i><span>${date(s.published_at)}</span></span></span><span class="signal-right"><span class="pill ${s.severity.toLowerCase()}"><i></i>${esc(s.severity)}</span><span class="signal-category">${esc(s.product || s.category)}</span></span></button>`; }
function signalDetails(s) { if (!s) return '<div class="empty-state">No signals yet. Refresh the source feed to load the latest public advisories.</div>'; const related=state.cases.filter(c=>c.signal_id===s.id); return `<div class="focus-content"><div class="focus-meta"><span class="pill ${s.severity.toLowerCase()}"><i></i>${esc(s.severity)} priority</span><span>${esc(s.id)}</span></div><h3>${esc(s.title)}</h3><p>${esc(s.summary)}</p><div class="focus-divider"></div><div class="detail-grid"><div><span>SOURCE</span><strong>${esc(s.source_name)}</strong></div><div><span>ADDED</span><strong>${date(s.published_at)}</strong></div><div><span>VENDOR</span><strong>${esc(s.vendor || 'Unknown')}</strong></div><div><span>PRODUCT</span><strong>${esc(s.product || 'Unknown')}</strong></div><div><span>DUE DATE</span><strong>${esc(s.due_date || 'Not specified')}</strong></div><div><span>CASES</span><strong>${related.length}</strong></div></div><div class="indicator-title">SOURCE & EVIDENCE</div><a class="source-link" href="${esc(s.source_url)}" target="_blank" rel="noopener noreferrer">Open official source ${icon('external',15)}</a><button class="button detail-action" id="investigateButton">Create investigation ${icon('arrow',16)}</button></div>`; }
function feedPanel() { const q=state.query.toLowerCase(); const list=state.signals.filter(s=>(state.filter==='All'||s.severity===state.filter) && (state.sourceFilter==='All sources'||s.source_name===state.sourceFilter) && `${s.id} ${s.title} ${s.vendor} ${s.product} ${s.summary}`.toLowerCase().includes(q)); return `<section class="panel feed-panel"><div class="panel-heading"><div><div class="mini-label">OFFICIAL PUBLIC SOURCE</div><h2>Threat signals <span class="count">${list.length}</span></h2></div><button class="text-button" id="syncButton">${icon('refresh',16)} Refresh source</button></div><div class="feed-controls"><div class="search-wrap">${icon('search',17)}<input id="searchInput" placeholder="Search CVE, vendor, product" value="${esc(state.query)}" aria-label="Search signals" /></div><select id="sourceFilter" class="source-filter" aria-label="Filter source"><option>All sources</option><option ${state.sourceFilter==='CISA KEV'?'selected':''}>CISA KEV</option><option ${state.sourceFilter==='CISA Advisories'?'selected':''}>CISA Advisories</option></select><div class="filter-tabs" role="group" aria-label="Filter severity">${['All','Critical','High','Medium'].map(f=>`<button class="filter ${state.filter===f?'selected':''}" data-filter="${f}">${f}</button>`).join('')}</div></div><div class="signal-list">${list.length?list.map(signalRow).join(''):`<div class="empty-state">${state.signals.length?'No signals match your search.':'No feed data yet. Select Refresh source.'}</div>`}</div><div class="feed-footer"><span>Sources: CISA KEV + Advisories</span><span>Updated ${date(state.feed?.last_success_at)}</span></div></section>`; }
function casesPanel() { return `<section class="panel cases-panel"><div class="panel-heading"><div><div class="mini-label">INVESTIGATIONS</div><h2>Cases <span class="count">${state.cases.length}</span></h2></div><button class="button primary" id="newCaseInline">${icon('plus',16)} New case</button></div>${state.cases.length?`<div class="cases-list">${state.cases.map(c=>`<article class="case-item"><div><div class="case-top"><span class="pill ${c.severity.toLowerCase()}"><i></i>${esc(c.severity)}</span><span class="case-date">${date(c.created_at)}</span></div><h3>${esc(c.title)}</h3><p>${esc(c.summary)}</p><small>${c.signal_id?`Linked signal: ${esc(c.signal_id)}`:'Analyst case'}</small></div><label class="status-select">Status<select data-case-status="${esc(c.id)}"><option ${c.status==='Open'?'selected':''}>Open</option><option ${c.status==='Investigating'?'selected':''}>Investigating</option><option ${c.status==='Resolved'?'selected':''}>Resolved</option></select></label></article>`).join('')}</div>`:'<div class="empty-state">No cases yet. Create one from a signal or add a new case.</div>'}</section>`; }
function graphPanel() { const selected=selectedSignal(); const vendors=[...new Set(state.signals.map(s=>s.vendor).filter(Boolean))]; return `<section class="panel graph-panel"><div class="panel-heading"><div><div class="mini-label">RELATIONSHIPS</div><h2>Entity graph</h2></div></div><div class="graph-content"><p>Observed relationships are derived from the official source’s vendor and product fields. Select a signal to inspect its connections.</p><div class="graph-stats"><div><strong>${vendors.length}</strong><span>Vendors</span></div><div><strong>${new Set(state.signals.map(s=>s.product).filter(Boolean)).size}</strong><span>Products</span></div><div><strong>${state.signals.length}</strong><span>Vulnerabilities</span></div></div>${selected?`<div class="relation-chain"><span>${esc(selected.vendor||'Unknown vendor')}</span><b>→</b><span>${esc(selected.product||'Unknown product')}</span><b>→</b><span>${esc(selected.id)}</span></div><a class="source-link" href="${esc(selected.source_url)}" target="_blank" rel="noopener noreferrer">View source ${icon('external',15)}</a>`:''}<div class="mini-label" style="margin-top:27px">SELECT A SIGNAL</div><div class="graph-list">${state.signals.slice(0,30).map(s=>`<button data-signal="${esc(s.id)}" class="graph-signal">${esc(s.id)} <span>${esc(s.vendor||'')}</span></button>`).join('')}</div></div></section>`; }
function reportsPanel() { return `<section class="panel report-panel"><div class="panel-heading"><div><div class="mini-label">EXPORT</div><h2>Intelligence report</h2></div></div><div class="report-content"><p>Download the current source signals and your cases as a JSON file. The export includes source links and timestamps.</p><div class="report-summary"><div><span>Signals</span><strong>${state.signals.length}</strong></div><div><span>Cases</span><strong>${state.cases.length}</strong></div><div><span>Last source refresh</span><strong>${date(state.feed?.last_success_at)}</strong></div></div><button class="button primary" id="reportDownload">${icon('download',16)} Download report</button></div></section>`; }
function settingsPanel() { return `<section class="panel report-panel"><div class="panel-heading"><div><div class="mini-label">WORKSPACE</div><h2>Settings</h2></div></div><div class="report-content"><div class="setting-row"><span>Signed in as</span><strong>${esc(state.user.email)}</strong></div><div class="setting-row"><span>Signal source</span><strong>CISA KEV + official advisories</strong></div><div class="setting-row"><span>Last successful refresh</span><strong>${date(state.feed?.last_success_at)}</strong></div><button class="button ghost" id="signOutButton">Sign out</button></div></section>`; }

function sourceHealth(feed, name) {
  const ok = Boolean(feed?.last_success_at);
  return `<div class="source-item"><span class="source-symbol">${icon('signals', 18)}</span><div><strong>${name}</strong><small>${ok ? `Synced ${date(feed.last_success_at)}` : 'Awaiting first sync'}</small></div><span class="source-state ${ok ? 'healthy' : ''}">${ok ? 'Ready' : 'Pending'}</span></div>`;
}

function overviewPanel() {
  const counts = Object.fromEntries(['Critical', 'High', 'Medium', 'Low'].map(level => [level, state.signals.filter(s => s.severity === level).length]));
  const maxPriority = Math.max(...Object.values(counts), 1);
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d.toISOString().slice(0, 10); });
  const daily = days.map(day => state.signals.filter(s => s.published_at?.slice(0, 10) === day).length);
  const maxDay = Math.max(...daily, 1);
  const openCases = state.cases.filter(c => c.status !== 'Resolved').slice(0, 3);
  return `<div class="overview-layout">
    <section class="panel overview-trend"><div class="panel-heading"><div><div class="mini-label">PUBLIC INTELLIGENCE</div><h2>Publication activity</h2></div><span class="panel-caption">LAST 7 DAYS</span></div><div class="trend-total"><strong>${daily.reduce((a,b)=>a+b,0)}</strong><span>signals published in this period</span></div><div class="trend-chart" role="img" aria-label="Signals published on each of the last seven days">${daily.map((value, i) => `<div class="trend-column"><span class="trend-value">${value}</span><div class="trend-track"><i style="height:${Math.max(value / maxDay * 100, value ? 8 : 2)}%"></i></div><small>${new Date(`${days[i]}T12:00:00`).toLocaleDateString('en-IN',{weekday:'short'})}</small></div>`).join('')}</div></section>
    <section class="panel overview-priority"><div class="panel-heading"><div><div class="mini-label">TRIAGE</div><h2>Priority mix</h2></div></div><div class="priority-list">${Object.entries(counts).map(([level, count]) => `<div class="priority-item"><div><span class="priority-dot ${level.toLowerCase()}"></span><span>${level}</span><strong>${count}</strong></div><div class="priority-track"><i class="${level.toLowerCase()}" style="width:${count / maxPriority * 100}%"></i></div></div>`).join('')}</div><p class="panel-footnote">Priority is assigned by the source ingestion rules. Analyst review is required.</p></section>
    <section class="panel overview-sources"><div class="panel-heading"><div><div class="mini-label">COLLECTION</div><h2>Source health</h2></div><button class="text-button" id="overviewSync">${icon('refresh', 16)} Refresh</button></div><div class="source-list">${sourceHealth(state.feed, 'CISA Known Exploited Vulnerabilities')}${sourceHealth(state.advisoryFeed, 'CISA advisories')}</div></section>
    <section class="panel overview-cases"><div class="panel-heading"><div><div class="mini-label">WORKFLOW</div><h2>Active investigations</h2></div><button class="text-button" data-nav="Cases">View all ${icon('arrow', 15)}</button></div>${openCases.length ? `<div class="overview-case-list">${openCases.map(c => `<article><span class="pill ${c.severity.toLowerCase()}"><i></i>${esc(c.severity)}</span><div><strong>${esc(c.title)}</strong><small>${esc(c.status)} · ${date(c.created_at)}</small></div></article>`).join('')}</div>` : '<div class="empty-state">No active investigations. Create a case from a signal to begin tracking it.</div>'}</section>
    <div class="overview-feed">${feedPanel()}</div>
    <div class="overview-inspector"><section class="panel focus-panel"><div class="panel-heading"><div><div class="mini-label">QUICK INSPECT</div><h2>Selected signal</h2></div>${icon('signals', 19)}</div>${signalDetails(selectedSignal())}</section></div>
  </div>`;
}

function signalWorkspace() {
  return `<div class="dashboard-grid">${feedPanel()}<section class="panel focus-panel"><div class="panel-heading"><div><div class="mini-label">SOURCE EVIDENCE</div><h2>Signal inspector</h2></div>${icon('signals', 19)}</div>${signalDetails(selectedSignal())}</section></div>`;
}

function render() {
  if (!state.user) return renderAccess();
  const views=[['Overview','overview'],['Signal Feed','signals'],['Cases','cases'],['Entity Graph','graph'],['Reports','reports']];
  const main = state.view==='Overview' ? overviewPanel() : state.view==='Signal Feed' ? signalWorkspace() : state.view==='Cases' ? casesPanel() : state.view==='Entity Graph' ? graphPanel() : state.view==='Reports' ? reportsPanel() : settingsPanel();
  app.innerHTML=`<div class="shell"><aside class="sidebar" id="sidebar"><div class="brand"><div class="brand-mark"><div></div></div><div><strong>SENTINEL</strong><span>INTELLIGENCE PLATFORM</span></div></div><div class="workspace-label">WORKSPACE</div><nav class="nav" aria-label="Main navigation">${views.map(([name,glyph])=>`<button class="nav-item ${state.view===name?'active':''}" data-nav="${name}">${icon(glyph)}<span>${name}</span></button>`).join('')}</nav><div class="sidebar-bottom"><div class="workspace-label">SYSTEM</div><button class="nav-item ${state.view==='Settings'?'active':''}" data-nav="Settings">${icon('settings')}<span>Settings</span></button><div class="system-card"><div class="system-line"><span class="live-dot"></span> Supabase connected</div><small>Last sync: ${date(state.feed?.last_success_at)}</small></div><div class="profile"><div class="avatar">${esc(state.user.email?.slice(0,2).toUpperCase())}</div><div><strong>Analyst workspace</strong><span>${esc(state.user.email)}</span></div></div></div></aside><div class="main-wrap"><header class="topbar"><button class="icon-button mobile-menu" id="menuButton" aria-label="Open menu">${icon('menu')}</button><div class="breadcrumb">Workspace <span>/</span> <strong>${esc(state.view)}</strong></div><div class="top-actions"><span class="environment"><span class="live-dot"></span> CONNECTED</span><div class="top-avatar">${esc(state.user.email?.slice(0,2).toUpperCase())}</div></div></header><main class="content"><div class="page-head"><div><div class="eyebrow"><span class="eyebrow-line"></span> COMMAND CENTER</div><h1>${state.view==='Overview'?'Intelligence overview':esc(state.view)}</h1><p>${state.view==='Overview'?'Public-source threat intelligence with persistent investigations.':'Live data and case activity from your connected workspace.'}</p></div><div class="head-buttons"><button class="button ghost" id="exportButton">${icon('download',16)} Export</button><button class="button primary" id="newCaseButton">${icon('plus',17)} New case</button></div></div>${state.error?`<div class="error-banner">${esc(state.error)} <button id="retryButton">Retry</button></div>`:''}${state.loading?'<div class="loading-banner">Loading workspace data…</div>':''}<section class="metrics" aria-label="Key metrics">${metric('Source signals',state.signals.length,'Official source records','signals','#a9adff')}${metric('Critical priority',state.signals.filter(s=>s.severity==='Critical').length,'Rule-based triage','signals','#ff8d8f')}${metric('Open cases',state.cases.filter(c=>c.status!=='Resolved').length,'Your investigations','cases','#82dbc7')}${metric('Last sync',state.feed?.last_success_at?date(state.feed.last_success_at).split(',')[0]:'Never','Official source feed','refresh','#e5bf81')}</section>${main}<footer>Sentinel Intelligence Platform <span>·</span> CISA public sources <span>·</span> Analyst review required</footer></main></div></div><div id="modalRoot"></div><div id="toast" role="status"></div>`;
  bind();
}

function bind() {
  document.querySelectorAll('[data-nav]').forEach(el=>el.onclick=()=>{state.view=el.dataset.nav;render();document.getElementById('sidebar').classList.remove('open');});
  document.getElementById('sourceFilter')?.addEventListener('change', e => { state.sourceFilter=e.target.value; render(); });
  document.querySelectorAll('[data-filter]').forEach(el=>el.onclick=()=>{state.filter=el.dataset.filter;render();});
  document.querySelectorAll('[data-signal]').forEach(el=>el.onclick=()=>{state.selected=el.dataset.signal;if(state.view==='Entity Graph')state.view='Signal Feed';render();});
  const input=document.getElementById('searchInput'); if(input) input.oninput=e=>{state.query=e.target.value;const pos=e.target.selectionStart;render();const next=document.getElementById('searchInput');next.focus();next.setSelectionRange(pos,pos);};
  document.getElementById('syncButton')?.addEventListener('click',()=>loadData({refreshFeed:true}));
  document.getElementById('overviewSync')?.addEventListener('click',()=>loadData({refreshFeed:true}));
  document.getElementById('retryButton')?.addEventListener('click',()=>loadData());
  document.getElementById('newCaseButton').onclick=()=>showCaseForm();
  document.getElementById('newCaseInline')?.addEventListener('click',()=>showCaseForm());
  document.getElementById('investigateButton')?.addEventListener('click',()=>showCaseForm(selectedSignal()));
  document.getElementById('exportButton').onclick=exportReport;
  document.getElementById('reportDownload')?.addEventListener('click',exportReport);
  document.getElementById('signOutButton')?.addEventListener('click',()=>db.auth.signOut());
  document.getElementById('menuButton').onclick=()=>document.getElementById('sidebar').classList.toggle('open');
  document.querySelectorAll('[data-case-status]').forEach(el=>el.onchange=async()=>{const {error}=await db.from('cases').update({status:el.value}).eq('id',el.dataset.caseStatus);if(error){toast(error.message);await loadData();}else{toast('Case status saved.');await loadData();}});
}

function showCaseForm(signal=null) { document.getElementById('modalRoot').innerHTML=`<div class="modal-backdrop" id="modalBackdrop"><form class="modal" id="caseForm"><div class="modal-head"><div><span class="mini-label">INVESTIGATION</span><h2>Create a case</h2></div><button type="button" class="icon-button" id="closeModal" aria-label="Close">${icon('close')}</button></div><p>${signal?`Linked to ${esc(signal.id)} from ${esc(signal.source_name)}.`:'Document an investigation for analyst review.'}</p><label>Case title<input name="title" required minlength="3" maxlength="160" value="${signal?esc(`Investigate ${signal.id}: ${signal.title}`):''}" placeholder="Describe the investigation" /></label><div class="form-row"><label>Severity<select name="severity">${['Critical','High','Medium','Low'].map(v=>`<option ${signal?.severity===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Status<select name="status"><option>Open</option><option>Investigating</option></select></label></div><label>Summary<textarea name="summary" required minlength="10" maxlength="5000" rows="5" placeholder="Record evidence, scope, and next steps.">${signal?esc(signal.summary):''}</textarea></label><div class="modal-actions"><button type="button" class="button ghost" id="cancelModal">Cancel</button><button type="submit" class="button primary">Save case</button></div></form></div>`;const close=()=>document.getElementById('modalRoot').innerHTML='';document.getElementById('closeModal').onclick=close;document.getElementById('cancelModal').onclick=close;document.getElementById('modalBackdrop').onclick=e=>{if(e.target.id==='modalBackdrop')close()};document.getElementById('caseForm').onsubmit=async e=>{e.preventDefault();const form=new FormData(e.currentTarget);const payload={owner_id:state.user.id,signal_id:signal?.id||null,title:String(form.get('title')).trim(),severity:String(form.get('severity')),status:String(form.get('status')),summary:String(form.get('summary')).trim()};const submit=e.currentTarget.querySelector('[type=submit]');submit.disabled=true;const {error}=await db.from('cases').insert(payload);if(error){toast(error.message);submit.disabled=false;}else{close();state.view='Cases';await loadData();toast('Case saved to Supabase.');}};document.querySelector('.modal input').focus(); }
function exportReport() { const payload={generated_at:new Date().toISOString(),source:'CISA public sources',last_sync:state.feed?.last_success_at||null,signals:state.signals,cases:state.cases};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`sentinel-report-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Report downloaded.'); }

if (db) {
  db.auth.onAuthStateChange((_event,session)=>{const next=session?.user||null;if(next?.id!==state.user?.id){state.user=next;if(next)loadData({refreshFeed:true});else renderAccess();}});
  db.auth.getSession().then(({data})=>{if(data.session?.user){state.user=data.session.user;loadData({refreshFeed:true});}else renderAccess();});
} else renderAccess();
