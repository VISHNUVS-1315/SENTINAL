import './style.css';

const seed = [
  { id: 'SIG-2841', title: 'Coordinated phishing campaign targeting banking customers', source: 'Open web · 14 sources', category: 'Phishing', severity: 'Critical', confidence: 96, time: '2 min ago', status: 'New', summary: 'Multiple lookalike banking domains and social posts are directing users to a credential collection page. The activity shares infrastructure and timing patterns.', indicators: ['secure-axisbank-login.net', '185.220.101.42', '6 linked domains'], entity: 'Financial services', trend: [28,34,30,48,42,67,82,96] },
  { id: 'SIG-2840', title: 'Leaked credentials advertised on public forum', source: 'Public forum · 3 sources', category: 'Data leak', severity: 'High', confidence: 89, time: '8 min ago', status: 'Investigating', summary: 'A public post advertises a sample of credentials associated with a regional service provider. Authenticity requires analyst validation.', indicators: ['Public forum post', 'Sample dataset', '2 related aliases'], entity: 'Service provider', trend: [18,21,19,32,48,54,70,77] },
  { id: 'SIG-2839', title: 'Impersonation accounts spreading fraudulent investment links', source: 'Social media · 9 sources', category: 'Impersonation', severity: 'High', confidence: 87, time: '18 min ago', status: 'New', summary: 'A cluster of newly created accounts uses similar profile assets and messaging to direct users to investment scam landing pages.', indicators: ['9 public accounts', '3 landing pages', 'Shared profile image'], entity: 'Public figures', trend: [16,25,24,40,38,60,62,75] },
  { id: 'SIG-2838', title: 'Malware distribution link gaining traction', source: 'Open web · 6 sources', category: 'Malware', severity: 'Medium', confidence: 78, time: '34 min ago', status: 'Investigating', summary: 'A download link is being reposted across public channels. Automated checks flag a suspicious executable, pending manual review.', indicators: ['Download URL', 'SHA256 available', '6 public mentions'], entity: 'General public', trend: [12,15,27,22,36,46,45,58] },
  { id: 'SIG-2837', title: 'Suspicious recruitment messages with payment request', source: 'Social media · 4 sources', category: 'Fraud', severity: 'Medium', confidence: 74, time: '1 hr ago', status: 'Resolved', summary: 'Public job posts and direct-contact instructions request upfront processing fees from applicants. The reported posts have been archived.', indicators: ['4 public posts', 'Payment handle', 'Archive captured'], entity: 'Job seekers', trend: [13,22,31,28,25,18,12,8] },
];

const saved = JSON.parse(localStorage.getItem('sentinel-signals') || 'null');
let signals = Array.isArray(saved) ? saved : seed;
let selected = signals[0]?.id;
let severityFilter = 'All';
let search = '';
let activeNav = 'Overview';

const icons = {
  overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  signals: '<path d="M3 12h3l3-7 5 14 3-7h4"/>',
  cases: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 5V3h8v2M3 10h18"/>',
  graph: '<circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="m7 11 10-5M7 13l10 5"/>',
  reports: '<path d="M6 3h9l4 4v14H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 13h8M8 17h8"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06-1.87 1.87-.06-.06A1.7 1.7 0 0 0 16 18.4a1.7 1.7 0 0 0-1 1.56V20h-2v-.04A1.7 1.7 0 0 0 11.4 18.4a1.7 1.7 0 0 0-1.87.34l-.06.06-1.87-1.87.06-.06A1.7 1.7 0 0 0 8 15a1.7 1.7 0 0 0-1.56-1H6v-2h.44A1.7 1.7 0 0 0 8 10.4a1.7 1.7 0 0 0-.34-1.87L7.6 8.47 9.47 6.6l.06.06A1.7 1.7 0 0 0 11.4 7 1.7 1.7 0 0 0 13 5.44V5h2v.44A1.7 1.7 0 0 0 16.6 7a1.7 1.7 0 0 0 1.87-.34l.06-.06 1.87 1.87-.06.06A1.7 1.7 0 0 0 20 10.4a1.7 1.7 0 0 0 1.56 1H22v2h-.44A1.7 1.7 0 0 0 20 15Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 17v3h16v-3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
const icon = (name, size=18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const persist = () => localStorage.setItem('sentinel-signals', JSON.stringify(signals));
const current = () => signals.find(s => s.id === selected) || signals[0];
const spark = (values, color='#aeb7ff') => `<svg viewBox="0 0 100 38" preserveAspectRatio="none" class="spark"><polyline points="${values.map((v,i)=>`${i*100/(values.length-1)},${38-v*.34}`).join(' ')}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function render() {
  const filtered = signals.filter(s => (severityFilter === 'All' || s.severity === severityFilter) && `${s.title} ${s.category} ${s.id} ${s.source}`.toLowerCase().includes(search.toLowerCase()));
  const open = signals.filter(s => s.status !== 'Resolved').length;
  const critical = signals.filter(s => s.severity === 'Critical' && s.status !== 'Resolved').length;
  const item = current();
  document.getElementById('app').innerHTML = `
    <div class="shell">
      <aside class="sidebar" id="sidebar">
        <div class="brand"><div class="brand-mark"><div></div></div><div><strong>SENTINEL</strong><span>INTELLIGENCE PLATFORM</span></div></div>
        <div class="workspace-label">WORKSPACE</div>
        <nav class="nav" aria-label="Main navigation">
          ${[['Overview','overview'],['Signal Feed','signals'],['Cases','cases'],['Entity Graph','graph'],['Reports','reports']].map(([name, glyph])=>`<button class="nav-item ${activeNav===name?'active':''}" data-nav="${name}">${icon(glyph)}<span>${name}</span>${name==='Signal Feed'?`<em>${signals.filter(s=>s.status==='New').length}</em>`:''}</button>`).join('')}
        </nav>
        <div class="sidebar-bottom"><div class="workspace-label">SYSTEM</div><button class="nav-item" data-nav="Settings">${icon('settings')}<span>Settings</span></button><div class="system-card"><div class="system-line"><span class="live-dot"></span> All systems operational</div><small>Monitoring public sources</small><div class="system-bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div><div class="profile"><div class="avatar">AN</div><div><strong>Analyst Workspace</strong><span>Demo environment</span></div><span class="profile-more">•••</span></div></div>
      </aside>
      <div class="main-wrap">
        <header class="topbar"><button class="icon-button mobile-menu" id="menuButton" aria-label="Open menu">${icon('menu')}</button><div class="breadcrumb">Workspace <span>/</span> <strong>${activeNav}</strong></div><div class="top-actions"><span class="environment"><span class="live-dot"></span> LIVE MONITORING</span><button class="icon-button" id="notifyButton" title="Notifications" aria-label="Notifications">${icon('bell')}</button><div class="top-avatar">AN</div></div></header>
        <main class="content">
          <div class="page-head"><div><div class="eyebrow"><span class="eyebrow-line"></span> COMMAND CENTER <span class="head-date">/ ${new Date().toLocaleDateString('en-US',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase()}</span></div><h1>${activeNav === 'Overview' ? 'Intelligence overview' : escapeHtml(activeNav)}</h1><p>${activeNav === 'Overview' ? 'A clear view of emerging threats across your digital landscape.' : activeNav === 'Signal Feed' ? 'Review and triage publicly observed threat signals.' : activeNav === 'Cases' ? 'Track active investigations and response progress.' : activeNav === 'Reports' ? 'Export the current intelligence snapshot.' : activeNav === 'Entity Graph' ? 'Explore relationships among observed indicators.' : 'Configure your demo workspace.'}</p></div><div class="head-buttons"><button class="button ghost" id="exportButton">${icon('download',16)} Export report</button><button class="button primary" id="newCaseButton">${icon('plus',17)} New case</button></div></div>
          <div class="demo-note"><span class="demo-icon">◎</span><span><strong>Prototype workspace</strong> · Signals are illustrative sample data. No live collection, external monitoring, or AI classification is connected.</span></div>
          <section class="metrics" aria-label="Key metrics">
            ${metric('Active signals', signals.length, '+12.8%', 'vs. last 24 hours', 'signals', '#a9adff')}
            ${metric('Critical alerts', critical, 'Requires action', 'high priority signals', 'bell', '#ff8d8f')}
            ${metric('Open cases', open, `${signals.filter(s=>s.status==='Investigating').length} in progress`, 'across all categories', 'cases', '#82dbc7')}
            ${metric('Sources monitored', 24, 'Public sources', 'illustrative coverage', 'graph', '#e5bf81')}
          </section>
          <div class="dashboard-grid">
            <section class="panel feed-panel"><div class="panel-heading"><div><div class="mini-label">REAL-TIME INTELLIGENCE</div><h2>Threat signals <span class="count">${filtered.length}</span></h2></div><button class="text-button" id="viewAll">View all ${icon('arrow',16)}</button></div><div class="feed-controls"><div class="search-wrap">${icon('search',17)}<input id="searchInput" placeholder="Search signals, entities, or IDs" value="${escapeHtml(search)}" aria-label="Search signals" /></div><div class="filter-tabs" role="group" aria-label="Filter severity">${['All','Critical','High','Medium'].map(f=>`<button class="filter ${severityFilter===f?'selected':''}" data-filter="${f}">${f}</button>`).join('')}</div></div><div class="signal-list">${filtered.length ? filtered.map(signalRow).join('') : '<div class="empty-state">No signals match your search.</div>'}</div><div class="feed-footer"><span><span class="live-dot"></span> Feed updated just now</span><span>Showing ${filtered.length} of ${signals.length} signals</span></div></section>
            <div class="right-stack"><section class="panel focus-panel"><div class="panel-heading"><div><div class="mini-label">SIGNAL INSPECTOR</div><h2>Signal details</h2></div><span class="panel-icon">${icon('signals',19)}</span></div>${item ? `<div class="focus-content"><div class="focus-meta"><span class="pill ${item.severity.toLowerCase()}"><i></i>${item.severity} severity</span><span>${item.id}</span></div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.summary)}</p><div class="focus-divider"></div><div class="detail-grid"><div><span>CATEGORY</span><strong>${escapeHtml(item.category)}</strong></div><div><span>CONFIDENCE</span><strong>${item.confidence}%</strong></div><div><span>AFFECTED ENTITY</span><strong>${escapeHtml(item.entity)}</strong></div><div><span>STATUS</span><strong>${escapeHtml(item.status)}</strong></div></div><div class="indicator-title">KEY INDICATORS</div><div class="indicator-list">${item.indicators.map(v=>`<span>${escapeHtml(v)}</span>`).join('')}</div><button class="button detail-action" id="statusButton">${item.status==='Resolved'?'Reopen signal':item.status==='New'?'Start investigation':'Mark resolved'} ${icon('arrow',16)}</button></div>` : '<div class="empty-state">Select a signal to inspect.</div>'}</section><section class="panel activity-panel"><div class="panel-heading"><div><div class="mini-label">OPERATIONS</div><h2>Activity snapshot</h2></div><span class="activity-period">TODAY</span></div><div class="activity-row"><div class="activity-icon purple">${icon('signals',17)}</div><div><strong>Signals analyzed</strong><span>Across public digital sources</span></div><b>${signals.length}</b></div><div class="activity-row"><div class="activity-icon mint">${icon('cases',17)}</div><div><strong>Under investigation</strong><span>Awaiting analyst decision</span></div><b>${signals.filter(s=>s.status==='Investigating').length}</b></div><div class="activity-row"><div class="activity-icon coral">${icon('bell',17)}</div><div><strong>Priority escalation</strong><span>Critical and high severity</span></div><b>${signals.filter(s=>['Critical','High'].includes(s.severity)&&s.status!=='Resolved').length}</b></div></section></div>
          </div>
          <footer>Sentinel Intelligence Platform <span>·</span> Concept prototype for PS 2 <span>·</span> Public source intelligence only</footer>
        </main>
      </div>
    </div><div id="modalRoot"></div><div id="toast" role="status"></div>`;
  bind();
}

function metric(label, value, badge, description, glyph, color) { return `<article class="metric"><div class="metric-top"><span>${label}</span><span class="metric-icon" style="color:${color}">${icon(glyph,19)}</span></div><strong>${value.toString().padStart(2,'0')}</strong><div class="metric-bottom"><span class="metric-badge">${badge}</span><small>${description}</small></div><div class="metric-spark">${spark([16,25,20,36,28,52,43,64],color)}</div></article>`; }
function signalRow(s) { return `<button class="signal-row ${selected===s.id?'row-selected':''}" data-id="${s.id}"><span class="severity-line ${s.severity.toLowerCase()}"></span><span class="signal-main"><span class="signal-title">${escapeHtml(s.title)}</span><span class="signal-sub"><span>${escapeHtml(s.id)}</span><i>·</i><span>${escapeHtml(s.source)}</span><i>·</i><span>${escapeHtml(s.time)}</span></span></span><span class="signal-right"><span class="pill ${s.severity.toLowerCase()}"><i></i>${s.severity}</span><span class="signal-category">${escapeHtml(s.category)}</span></span><span class="row-arrow">${icon('chevron',17)}</span></button>`; }
function toast(message) { const el=document.getElementById('toast'); el.textContent=message; el.classList.add('visible'); clearTimeout(window.toastTimer); window.toastTimer=setTimeout(()=>el.classList.remove('visible'),3000); }
function bind() {
  document.querySelectorAll('[data-id]').forEach(el=>el.addEventListener('click',()=>{selected=el.dataset.id;render();}));
  document.querySelectorAll('[data-filter]').forEach(el=>el.addEventListener('click',()=>{severityFilter=el.dataset.filter;render();}));
  document.querySelectorAll('[data-nav]').forEach(el=>el.addEventListener('click',()=>{activeNav=el.dataset.nav;render();document.getElementById('sidebar').classList.remove('open');if(activeNav==='Reports')toast('Use Export report to download the current snapshot.');else if(activeNav==='Entity Graph')toast('Select a signal to inspect its linked indicators.');}));
  document.getElementById('searchInput').addEventListener('input',e=>{search=e.target.value;const pos=e.target.selectionStart;render();const input=document.getElementById('searchInput');input.focus();input.setSelectionRange(pos,pos);});
  document.getElementById('statusButton')?.addEventListener('click',()=>{const s=current();s.status=s.status==='New'?'Investigating':s.status==='Investigating'?'Resolved':'Investigating';persist();render();toast(`${s.id} marked ${s.status.toLowerCase()}.`);});
  document.getElementById('exportButton').addEventListener('click',exportReport);
  document.getElementById('newCaseButton').addEventListener('click',showNewCase);
  document.getElementById('viewAll').addEventListener('click',()=>{activeNav='Signal Feed';severityFilter='All';search='';render();toast('Showing all signals.');});
  document.getElementById('notifyButton').addEventListener('click',()=>toast(`${signals.filter(s=>s.status==='New').length} new signals need review.`));
  document.getElementById('menuButton').addEventListener('click',()=>document.getElementById('sidebar').classList.toggle('open'));
}
function exportReport() { const data={title:'Sentinel intelligence snapshot',generatedAt:new Date().toISOString(),prototype:true,signals}; const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='sentinel-intelligence-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Report downloaded.'); }
function showNewCase() { document.getElementById('modalRoot').innerHTML=`<div class="modal-backdrop" id="modalBackdrop"><form class="modal" id="caseForm"><div class="modal-head"><div><span class="mini-label">ANALYST WORKSPACE</span><h2>Create a new case</h2></div><button type="button" class="icon-button" id="closeModal" aria-label="Close">${icon('close')}</button></div><p>Add a signal for analyst review in this demo workspace.</p><label>Case title<input name="title" required maxlength="120" placeholder="Describe the observed activity" /></label><div class="form-row"><label>Category<select name="category"><option>Phishing</option><option>Fraud</option><option>Impersonation</option><option>Malware</option><option>Data leak</option><option>Other</option></select></label><label>Severity<select name="severity"><option>Medium</option><option>High</option><option>Critical</option></select></label></div><label>Summary<textarea name="summary" required maxlength="500" rows="4" placeholder="What was observed? Include public source context."></textarea></label><div class="modal-actions"><button type="button" class="button ghost" id="cancelModal">Cancel</button><button type="submit" class="button primary">Create case</button></div></form></div>`;const close=()=>document.getElementById('modalRoot').innerHTML='';document.getElementById('closeModal').onclick=close;document.getElementById('cancelModal').onclick=close;document.getElementById('modalBackdrop').onclick=e=>{if(e.target.id==='modalBackdrop')close()};document.getElementById('caseForm').onsubmit=e=>{e.preventDefault();const form=new FormData(e.currentTarget);const id=`SIG-${Math.max(2841,...signals.map(s=>Number(s.id.split('-')[1])||0))+1}`;signals.unshift({id,title:String(form.get('title')).trim(),category:String(form.get('category')),severity:String(form.get('severity')),summary:String(form.get('summary')).trim(),source:'Analyst entry · 1 source',confidence:0,time:'Just now',status:'New',indicators:['Analyst submitted'],entity:'To be assessed',trend:[10,10,10,10,10,10,10,10]});selected=id;persist();close();render();toast(`${id} created.`);};document.querySelector('.modal input').focus(); }

render();
