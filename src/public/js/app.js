let DATA = null;
let currentSort = { key: 'total', dir: 'desc' };
let searchQuery = '';

function fmt(n) {
  if (n == null || isNaN(n)) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 10_000) return (n / 1_000).toFixed(0) + 'K';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return n.toLocaleString();
}
function fmtFull(n) {
  if (n == null || isNaN(n)) return '0';
  return n.toLocaleString();
}

function modelClass(m) {
  if (m.includes('opus')) return 'model-opus';
  if (m.includes('sonnet')) return 'model-sonnet';
  if (m.includes('haiku')) return 'model-haiku';
  return 'model-unknown';
}
function modelShort(m) {
  // New format: claude-{family}-{major}-{minor}[-date]
  // e.g. claude-opus-4-6, claude-sonnet-4-6, claude-haiku-4-5-20251001
  let match = m.match(/^claude-(opus|sonnet|haiku)-(\d+)-(\d+)/i);
  if (match) {
    const name = match[1].charAt(0).toUpperCase() + match[1].slice(1);
    return name + ' ' + match[2] + '.' + match[3];
  }
  // Old format with sub-version: claude-3-5-{family} or claude-3-7-{family}
  match = m.match(/^claude-(\d+)-(\d+)-(opus|sonnet|haiku)/i);
  if (match) {
    const name = match[3].charAt(0).toUpperCase() + match[3].slice(1);
    return name + ' ' + match[1] + '.' + match[2];
  }
  // Old format: claude-3-{family}
  match = m.match(/^claude-(\d+)-(opus|sonnet|haiku)/i);
  if (match) {
    const name = match[2].charAt(0).toUpperCase() + match[2].slice(1);
    return name + ' ' + match[1];
  }
  if (m.includes('opus')) return 'Opus';
  if (m.includes('sonnet')) return 'Sonnet';
  if (m.includes('haiku')) return 'Haiku';
  return m;
}
function projectShort(p) {
  // Strip Windows drive prefix (e.g. D-- or C--)
  let s = p.replace(/^[A-Za-z]--/, '');
  // Iteratively strip known parent directory segments
  const known = /^(?:Users|home|user)-[^-]+-|^(?:GitHub|GitLab|git|Projects|projects|workspace|Workspace|Desktop|Documents|source|src|dev|Dev|code|Code|repos|Repos)-/;
  let prev;
  do { prev = s; s = s.replace(known, ''); } while (s !== prev && s.length > 0);
  return s || p;
}
function projectFull(p) {
  // Show the raw encoded name with Windows drive restored for readability
  return p.replace(/^([A-Za-z])--/, '$1:\\');
}
function escapeHtml(s) {
  const d = document.createElement('div'); d.textContent = s; return d.innerHTML;
}
function formatDate(d) {
  if (!d) return '';
  const parts = d.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[parseInt(parts[1])-1]} ${parseInt(parts[2])}`;
}

async function fetchData() {
  try {
    const res = await fetch('/api/data');
    const json = await res.json();
    if (!res.ok || json.error) {
      showError(json.error || `Server returned ${res.status}`);
      return;
    }
    if (!json.totals || !json.sessions) {
      showError('No session data found. Make sure you have used Claude Code at least once.');
      return;
    }
    DATA = json;
    render();
  } catch (err) {
    showError('Failed to load data: ' + err.message);
  }
}
function showError(msg) {
  document.getElementById('loading').style.display = 'none';
  document.getElementById('app').style.display = 'none';
  let el = document.getElementById('error-display');
  if (!el) {
    el = document.createElement('div');
    el.id = 'error-display';
    el.style.cssText = 'max-width:600px;margin:80px auto;padding:32px;text-align:center;font-family:inherit;';
    document.body.appendChild(el);
  }
  const safe = msg.replace(/</g, '&lt;');
  let hint = '';
  if (safe.includes('ENOENT') || safe.includes('not found')) {
    hint = '<p style="color:#94a3b8;font-size:13px;margin:0 0 20px">Make sure you have used Claude Code at least once. The data directory is created automatically.</p>';
  } else if (safe.includes('EPERM') || safe.includes('EACCES') || safe.includes('ermission')) {
    hint = '<p style="color:#94a3b8;font-size:13px;margin:0 0 20px">Try running with elevated permissions, or check file permissions on your ~/.claude directory.</p>';
  }
  el.innerHTML = '<div style="font-size:48px;margin-bottom:16px">&#9888;&#65039;</div>' +
    '<h2 style="margin:0 0 12px;color:#1a1a2e">Something went wrong</h2>' +
    '<p style="color:#64748b;margin:0 0 12px;line-height:1.6">' + safe + '</p>' + hint +
    '<button onclick="location.reload()" style="padding:8px 20px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;cursor:pointer;font-size:14px">Retry</button>';
}
function renderWarnings() {
  const warnings = DATA.warnings || [];
  const banner = document.getElementById('warningsBanner');
  if (!warnings.length) { banner.classList.remove('visible'); return; }
  banner.classList.add('visible');
  banner.innerHTML = '<button class="warn-close" onclick="this.parentElement.classList.remove(\'visible\')">&times;</button>' +
    '<strong>Heads up:</strong><ul>' + warnings.map(w => '<li>' + escapeHtml(w.message) + '</li>').join('') + '</ul>';
}
async function refreshData() {
  document.getElementById('loading').style.display = 'flex';
  document.getElementById('app').style.display = 'none';
  const errEl = document.getElementById('error-display');
  if (errEl) errEl.remove();
  try { await fetch('/api/refresh'); } catch {}
  await fetchData();
}

function render() {
  document.getElementById('loading').style.display = 'none';
  document.getElementById('app').style.display = 'block';
  renderWarnings();
  renderStats();
  renderInsights();
  renderDailyChart();
  renderModelChart();
  // renderProjectBreakdown(); // temporarily disabled
  renderTopPrompts();
  renderSessions();
}

// Stats
function renderStats() {
  const t = DATA.totals;
  const range = t.dateRange ? `${formatDate(t.dateRange.from)} - ${formatDate(t.dateRange.to)}` : '';
  document.getElementById('dateRange').textContent = range;

  const avgTokensPerMsg = t.totalQueries > 0 ? Math.round(t.totalTokens / t.totalQueries) : 0;

  const cards = [
    { label: 'Total Usage', value: fmt(t.totalTokens), sub: `${fmt(t.totalInputTokens)} input · ${fmt(t.totalCacheCreationTokens || 0)} cache writes · ${fmt(t.totalCacheReadTokens || 0)} cache reads · ${fmt(t.totalOutputTokens)} output`,
      tip: 'All tokens across your conversations. Input = fresh context, cache writes = first-time caching, cache reads = reused from cache (10x cheaper), output = Claude\'s responses.' },
    { label: 'Conversations', value: fmtFull(t.totalSessions), sub: `Each one used ~${fmt(t.avgTokensPerSession)} tokens on average`,
      tip: 'Each time you start Claude Code and begin chatting, that counts as one conversation. A new conversation starts fresh with no prior context.' },
    { label: 'Messages Sent', value: fmtFull(t.totalQueries), sub: `Each message used ~${fmt(avgTokensPerMsg)} tokens on average`,
      tip: 'Every time you hit Enter and send something to Claude, that is one message. This includes follow-up tool calls Claude makes automatically behind the scenes.' },
    { label: 'Cache Hit Rate', value: `${((t.cacheHitRate || 0) * 100).toFixed(0)}%`, sub: `${fmt(t.totalCacheReadTokens || 0)} tokens served from cache`,
      tip: 'The percentage of input tokens that were served from cache instead of being processed fresh. Higher is better -- cached tokens are 10x cheaper and help you stay under rate limits.' },
  ];

  document.getElementById('statsRow').innerHTML = cards.map((c, i) => `
    <div class="stat-card animate delay-${i + 1}">
      <div class="stat-label has-tooltip">${c.label}<span class="help-icon">?</span><div class="tooltip">${c.tip}</div></div>
      <div class="stat-value">${c.value}</div>
      <div class="stat-sub">${c.sub}</div>
    </div>`).join('');
}

// Insights
function renderInsights() {
  const insights = DATA.insights || [];
  const section = document.getElementById('insightsSection');
  if (!insights.length) { section.style.display = 'none'; return; }

  section.style.display = 'block';
  const emojis = { warning: '\u26A0\uFE0F', info: '\uD83D\uDCA1', neutral: '\uD83D\uDCC5' };

  document.getElementById('insightsList').innerHTML = insights.map((ins, i) => {
    const detailHtml = ins.description ? `<div class="insight-detail">${escapeHtml(ins.description)}</div>` : '';
    const actionHtml = ins.action ? `<div class="insight-action-tip">${escapeHtml(ins.action)}</div>` : '';
    return `<div class="insight-card ${ins.type} animate delay-${Math.min(i + 2, 5)}" onclick="this.classList.toggle('expanded')">
      <div class="insight-top">
        <div class="insight-indicator">${emojis[ins.type] || ''}</div>
        <div class="insight-title">${escapeHtml(ins.title)}</div>
        <div class="insight-arrow"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 4.5L6 7.5L9 4.5"/></svg></div>
      </div>
      <div class="insight-expand">
        ${detailHtml}
        ${actionHtml}
      </div>
    </div>`;
  }).join('');
}

// Daily chart -- 3 color stacked bars
function renderDailyChart() {
  const canvas = document.getElementById('dailyChart');
  const ctx = canvas.getContext('2d');
  const data = DATA.dailyUsage;
  if (!data.length) return;

  const dpr = window.devicePixelRatio || 1;
  const w = canvas.parentElement.clientWidth - 48;
  const h = 200;
  canvas.width = w * dpr; canvas.height = h * dpr;
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const maxTotal = Math.max(...data.map(d => d.totalTokens));
  const barW = Math.max(8, Math.min(32, (w - 52) / data.length - 3));
  const gap = 3;
  const chartH = h - 36;
  const startX = 48;

  // Grid
  ctx.font = '500 10px Inter, system-ui';
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const val = (maxTotal / 4) * i;
    const y = chartH - (chartH * i / 4) + 8;
    ctx.fillText(fmt(val), startX - 10, y + 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.04)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(startX, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // Gradients
  const inGrad = ctx.createLinearGradient(0, chartH + 8, 0, 0);
  inGrad.addColorStop(0, '#818CF8'); inGrad.addColorStop(1, '#6366F1');
  const cacheWriteGrad = ctx.createLinearGradient(0, chartH + 8, 0, 0);
  cacheWriteGrad.addColorStop(0, '#FB7185'); cacheWriteGrad.addColorStop(1, '#F43F5E');
  const cacheReadGrad = ctx.createLinearGradient(0, chartH + 8, 0, 0);
  cacheReadGrad.addColorStop(0, '#FBBF24'); cacheReadGrad.addColorStop(1, '#F59E0B');
  const outGrad = ctx.createLinearGradient(0, chartH + 8, 0, 0);
  outGrad.addColorStop(0, '#2DD4BF'); outGrad.addColorStop(1, '#14B8A6');

  const minH = 3; // minimum pixel height so small segments stay visible

  data.forEach((d, i) => {
    const x = startX + i * (barW + gap);
    const baseY = chartH + 8;
    const r = Math.min(4, barW / 2);
    let y = baseY;

    // Bottom: output (teal)
    let outH = (d.outputTokens / maxTotal) * chartH;
    if (d.outputTokens > 0) outH = Math.max(minH, outH);
    if (outH > 0) {
      ctx.fillStyle = outGrad;
      ctx.beginPath(); roundedRect(ctx, x, y - outH, barW, outH, r); ctx.fill();
      y -= outH;
    }

    // Cache reads (amber)
    let cacheRH = ((d.cacheReadTokens || 0) / maxTotal) * chartH;
    if ((d.cacheReadTokens || 0) > 0) cacheRH = Math.max(minH, cacheRH);
    if (cacheRH > 0) {
      ctx.fillStyle = cacheReadGrad;
      ctx.beginPath(); roundedRect(ctx, x, y - cacheRH, barW, cacheRH, 0); ctx.fill();
      y -= cacheRH;
    }

    // Cache writes (rose)
    let cacheWH = ((d.cacheCreationTokens || 0) / maxTotal) * chartH;
    if ((d.cacheCreationTokens || 0) > 0) cacheWH = Math.max(minH, cacheWH);
    if (cacheWH > 0) {
      ctx.fillStyle = cacheWriteGrad;
      ctx.beginPath(); roundedRect(ctx, x, y - cacheWH, barW, cacheWH, 0); ctx.fill();
      y -= cacheWH;
    }

    // Top: input (indigo)
    let freshH = (d.inputTokens / maxTotal) * chartH;
    if (d.inputTokens > 0) freshH = Math.max(minH, freshH);
    if (freshH > 0) {
      ctx.fillStyle = inGrad;
      ctx.beginPath(); roundedRect(ctx, x, y - freshH, barW, freshH, r); ctx.fill();
      y -= freshH;
    }
  });

  // X labels
  ctx.fillStyle = '#94A3B8'; ctx.textAlign = 'center';
  ctx.font = '500 10px Inter, system-ui';
  const step = Math.max(1, Math.floor(data.length / 7));
  data.forEach((d, i) => {
    if (i % step === 0 || i === data.length - 1) {
      const x = startX + i * (barW + gap) + barW / 2;
      ctx.fillText(formatDate(d.date), x, chartH + 24);
    }
  });
}

function roundedRect(ctx, x, y, w, h, r) {
  if (h <= 0) return;
  r = Math.min(r, h / 2, w / 2);
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Model donut
function renderModelChart() {
  const canvas = document.getElementById('modelChart');
  const ctx = canvas.getContext('2d');
  const data = DATA.modelBreakdown;
  if (!data.length) return;

  const dpr = window.devicePixelRatio || 1;
  const size = Math.min(180, canvas.parentElement.clientWidth - 48);
  canvas.width = size * dpr; canvas.height = size * dpr;
  canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
  ctx.scale(dpr, dpr);

  const cx = size/2, cy = size/2, r = size/2 - 6, innerR = r * 0.6;
  const total = data.reduce((s, d) => s + d.totalTokens, 0);

  const modelColors = { opus: ['#6366F1','#818CF8'], sonnet: ['#10B981','#34D399'], haiku: ['#F97316','#FB923C'] };
  function getColors(m) {
    for (const [k, c] of Object.entries(modelColors)) { if (m.includes(k)) return c; }
    return ['#94A3B8','#CBD5E1'];
  }

  let angle = -Math.PI / 2;
  const slices = [...data].sort((a, b) => b.totalTokens - a.totalTokens);

  slices.forEach(d => {
    const sa = (d.totalTokens / total) * Math.PI * 2;
    const [c1, c2] = getColors(d.model);

    ctx.beginPath();
    ctx.arc(cx, cy, r, angle, angle + sa);
    ctx.arc(cx, cy, innerR, angle + sa, angle, true);
    ctx.closePath();
    ctx.fillStyle = c1;
    ctx.fill();

    // Gap between slices
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
    angle += sa;
  });

  ctx.fillStyle = '#0F172A'; ctx.textAlign = 'center';
  ctx.font = '800 17px Inter, system-ui';
  ctx.fillText(fmt(total), cx, cy + 2);
  ctx.font = '500 10px Inter, system-ui';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('total', cx, cy + 16);

  document.getElementById('modelLegend').innerHTML = slices.map(d => {
    const pct = ((d.totalTokens / total) * 100).toFixed(1);
    return `<div class="legend-item">
      <div class="legend-dot" style="background:${getColors(d.model)[0]}"></div>
      <span><strong>${modelShort(d.model)}</strong> &ndash; ${fmt(d.totalTokens)} (${pct}%)</span>
    </div>`;
  }).join('');
}

// Project accordion
function toggleProjectDrawer(i) {
  const row = document.getElementById('proj-row-' + i);
  const drawer = document.getElementById('proj-drawer-' + i);
  const isOpen = drawer.classList.contains('open');
  row.classList.toggle('expanded', !isOpen);
  drawer.classList.toggle('open', !isOpen);
}

function buildDrawerContent(p) {
  if (!p.topPrompts || p.topPrompts.length === 0) {
    return '<div class="drawer-empty">No prompt data available</div>';
  }
  const items = p.topPrompts.map((pr, i) => {
    const toolEntries = Object.entries(pr.toolCounts || {}).sort((a, b) => b[1] - a[1]);
    const chips = toolEntries.map(([name, count]) =>
      '<span class="tool-chip">' + count + '\u00d7\u00a0' + escapeHtml(name) + '</span>'
    ).join('') + (pr.continuations > 0 ? '<span class="tool-chip">+' + pr.continuations + ' turns</span>' : '');
    const badge = '<span class="model-badge ' + modelClass(pr.model) + '"><span class="model-dot"></span>' + modelShort(pr.model) + '</span>';
    const tokVal = fmt(pr.totalTokens);
    const tokSub = fmt(pr.inputTokens) + ' / ' + fmt(pr.outputTokens);
    const promptText = escapeHtml(pr.prompt);
    const sid = pr.sessionId;
    return [
      '<div class="drawer-prompt-row" onclick="openDrilldown(\'' + sid + '\')">',
      '<div class="drawer-rank">' + (i + 1) + '</div>',
      '<div>',
      '<div class="drawer-prompt-text">' + promptText + '</div>',
      '<div class="drawer-prompt-meta">' + badge + chips + '</div>',
      '</div>',
      '<div class="drawer-tokens"><div class="value">' + tokVal + '</div><div class="sub">' + tokSub + '</div></div>',
      '</div>',
    ].join('');
  });
  return '<div class="drawer-prompt-list">' + items.join('') + '</div>';
}

// Project breakdown
function renderProjectBreakdown() {
  const projects = DATA.projectBreakdown;
  if (!projects || !projects.length) return;

  const countEl = document.getElementById('projectsCount');
  countEl.textContent = projects.length + ' project' + (projects.length === 1 ? '' : 's');

  const maxTokens = projects[0].totalTokens;
  const chevron = '<svg class="proj-chevron" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6l4 4-4 4"/></svg>';
  const rows = [];
  projects.forEach((p, i) => {
    const barPct = (p.totalTokens / maxTokens * 100).toFixed(1);
    const ariaLabel = p.modelBreakdown.map(m => modelShort(m.model) + ': ' + fmt(m.inputTokens) + ' input, ' + fmt(m.outputTokens) + ' output').join(', ');
    const pillItems = p.modelBreakdown.map(m =>
      '<li><span class="model-badge ' + modelClass(m.model) +
      '" aria-label="' + modelShort(m.model) + ': ' + fmt(m.inputTokens) + ' input, ' + fmt(m.outputTokens) + ' output">' +
      '<span class="model-dot" aria-hidden="true"></span>' +
      modelShort(m.model) +
      ' <span class="token-detail"><span aria-hidden="true">\u2193</span><span class="sr-only">in </span>' + fmt(m.inputTokens) + '</span>' +
      ' <span class="token-detail"><span aria-hidden="true">\u2191</span><span class="sr-only">out </span>' + fmt(m.outputTokens) + '</span>' +
      '</span></li>'
    ).join('');
    const summaryRow = [
      '<tr class="proj-row" id="proj-row-' + i + '" onclick="toggleProjectDrawer(' + i + ')">',
      '<td style="padding:10px 16px">',
      '<div style="display:flex;align-items:center;gap:6px">',
      chevron,
      '<div>',
      '<div class="proj-name" title="' + projectFull(p.project) + '">' + escapeHtml(projectShort(p.project)) + '</div>',
      '<ul class="model-pills" aria-label="Models used: ' + ariaLabel + '">' + pillItems + '</ul>',
      '</div></div></td>',
      '<td class="token-num" style="font-weight:700;vertical-align:top;padding-top:12px">',
      '<div style="display:flex;align-items:center;gap:8px;justify-content:flex-end">',
      '<div style="flex:1;max-width:60px;height:3px;background:var(--bg);border-radius:4px;overflow:hidden">',
      '<div style="width:' + barPct + '%;height:100%;background:var(--indigo);border-radius:4px"></div>',
      '</div><div><div>' + fmt(p.totalTokens) + '</div><div style="font-size:11px;font-weight:500;color:var(--text-tertiary);margin-top:1px">' + fmt(p.inputTokens) + ' in\u00a0\u00b7\u00a0' + fmt(p.outputTokens) + ' out</div></div></div></td>',
      '<td class="token-num" style="vertical-align:top;padding-top:12px">' + p.sessionCount + '</td>',
      '<td class="token-num" style="vertical-align:top;padding-top:12px">' + p.queryCount + '</td>',
      '</tr>',
    ].join('');
    const drawerRow = [
      '<tr class="proj-drawer" id="proj-drawer-' + i + '">',
      '<td colspan="4"><div class="proj-drawer-inner"><div class="proj-drawer-content">',
      buildDrawerContent(p),
      '</div></div></td></tr>',
    ].join('');
    rows.push(summaryRow, drawerRow);
  });
  document.getElementById('projectsBody').innerHTML = rows.join('');
}

// Top prompts
function renderTopPrompts() {
  const prompts = DATA.topPrompts;
  if (!prompts.length) return;
  const maxTokens = prompts[0].totalTokens;

  document.getElementById('topPromptsList').innerHTML = prompts.map((p, i) => {
    const freshIn = p.inputTokens + (p.cacheCreationTokens || 0);
    const cached = p.cacheReadTokens || 0;
    const total = freshIn + cached + p.outputTokens;
    const freshPct = total > 0 ? (freshIn / total) * 100 : 0;
    const cachePct = total > 0 ? (cached / total) * 100 : 0;
    const outPct = total > 0 ? (p.outputTokens / total) * 100 : 0;
    return `<div class="prompt-row" onclick="openDrilldown('${p.sessionId}')">
      <div class="prompt-rank">${i + 1}</div>
      <div>
        <div class="prompt-text">${escapeHtml(p.prompt)}</div>
        <div class="prompt-meta">${formatDate(p.date)} &middot; ${modelShort(p.model)}</div>
        <div class="token-bar-wrap" style="width:${Math.max(10, (p.totalTokens / maxTokens) * 100)}%">
          <div class="token-bar-in" style="width:${freshPct}%"></div>
          <div class="token-bar-cache" style="width:${cachePct}%"></div>
          <div class="token-bar-out" style="width:${outPct}%"></div>
        </div>
      </div>
      <div class="prompt-tokens">
        <div style="font-family:var(--mono);font-size:14px;font-weight:700;color:var(--indigo)">${fmt(p.totalTokens)}</div>
        <div class="sub">${fmt(p.inputTokens)} in / ${fmt(cached)} cached / ${fmt(p.outputTokens)} out</div>
      </div>
    </div>`;
  }).join('');
}

// Sessions
function renderSessions() {
  let sessions = [...DATA.sessions];
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    sessions = sessions.filter(s =>
      s.firstPrompt.toLowerCase().includes(q) ||
      s.model.toLowerCase().includes(q) ||
      projectShort(s.project).toLowerCase().includes(q)
    );
  }

  const sortFns = {
    date: (a, b) => (a.timestamp || '').localeCompare(b.timestamp || ''),
    prompt: (a, b) => a.firstPrompt.localeCompare(b.firstPrompt),
    model: (a, b) => a.model.localeCompare(b.model),
    queries: (a, b) => a.queryCount - b.queryCount,
    total: (a, b) => a.totalTokens - b.totalTokens,
    input: (a, b) => a.inputTokens - b.inputTokens,
    output: (a, b) => a.outputTokens - b.outputTokens,
  };
  const fn = sortFns[currentSort.key] || sortFns.total;
  sessions.sort((a, b) => currentSort.dir === 'desc' ? fn(b, a) : fn(a, b));

  document.getElementById('sessionCount').textContent = `${sessions.length} sessions`;

  document.getElementById('sessionsBody').innerHTML = sessions.map(s => `
    <tr onclick="openDrilldown('${s.sessionId}')">
      <td class="date-cell">
        ${formatDate(s.date)}
        <span class="project-tag" title="${escapeHtml(projectShort(s.project))}">${escapeHtml(projectShort(s.project))}</span>
      </td>
      <td><div class="prompt-preview" title="${escapeHtml(s.firstPrompt)}">${escapeHtml(s.firstPrompt)}</div></td>
      <td><span class="model-badge ${modelClass(s.model)}"><span class="model-dot"></span>${modelShort(s.model)}</span></td>
      <td class="token-num">${s.queryCount}</td>
      <td class="token-num" style="font-weight:700">${fmt(s.totalTokens)}</td>
      <td class="token-num">${fmt(s.inputTokens)}</td>
      <td class="token-num">${fmt(s.outputTokens)}</td>
    </tr>
  `).join('');
}

// Sort
document.querySelectorAll('.sessions-table th[data-sort]').forEach(th => {
  th.addEventListener('click', () => {
    const key = th.dataset.sort;
    if (currentSort.key === key) { currentSort.dir = currentSort.dir === 'desc' ? 'asc' : 'desc'; }
    else { currentSort = { key, dir: 'desc' }; }
    document.querySelectorAll('.sessions-table th').forEach(t => t.classList.remove('sorted'));
    th.classList.add('sorted');
    renderSessions();
  });
});

document.getElementById('searchInput').addEventListener('input', e => {
  searchQuery = e.target.value;
  renderSessions();
});

// Group session queries by user prompt (shared logic)
function groupSessionQueries(queries) {
  const grouped = [];
  let current = null;
  for (const q of queries) {
    if (q.userPrompt) {
      if (current) grouped.push(current);
      current = {
        prompt: q.userPrompt,
        inputTokens: q.inputTokens,
        outputTokens: q.outputTokens,
        cacheCreationTokens: q.cacheCreationTokens || 0,
        cacheReadTokens: q.cacheReadTokens || 0,
        totalTokens: q.totalTokens,
        cost: q.cost || 0,
        continuations: 0,
      };
    } else if (current) {
      current.inputTokens += q.inputTokens;
      current.outputTokens += q.outputTokens;
      current.cacheCreationTokens += (q.cacheCreationTokens || 0);
      current.cacheReadTokens += (q.cacheReadTokens || 0);
      current.totalTokens += q.totalTokens;
      current.cost += (q.cost || 0);
      current.continuations++;
    }
  }
  if (current) grouped.push(current);
  return grouped;
}

// Per-turn cost area chart
function renderTurnCostChart(grouped) {
  const wrap = document.getElementById('turnChartWrap');
  if (grouped.length < 6) { wrap.style.display = 'none'; return; }
  wrap.style.display = 'block';

  const canvas = document.getElementById('turnCostChart');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  // Force reflow so clientWidth is accurate after display change
  wrap.offsetHeight;
  const w = canvas.parentElement.clientWidth || wrap.clientWidth || 600;
  const h = 140;
  canvas.width = w * dpr; canvas.height = h * dpr;
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const costs = grouped.map(g => g.cost);
  const maxCost = Math.max(...costs);
  if (maxCost <= 0) { wrap.style.display = 'none'; return; }

  const padL = 52, padR = 16, padT = 12, padB = 28;
  const chartW = w - padL - padR;
  const chartH = h - padT - padB;

  // Grid lines
  ctx.font = '500 10px Inter, system-ui';
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 3; i++) {
    const val = (maxCost / 3) * i;
    const y = padT + chartH - (chartH * i / 3);
    ctx.fillText('$' + val.toFixed(3), padL - 8, y + 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.04)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
  }

  const stepX = grouped.length > 1 ? chartW / (grouped.length - 1) : chartW;

  // Find the most expensive turn — that's where /clear would have helped most.
  // The line says "a /clear before this turn would have reduced its cost."
  let inflectionIdx = -1;
  if (grouped.length >= 6) {
    const sorted = costs.map((c, i) => ({ c, i })).sort((a, b) => b.c - a.c);
    const topIdx = sorted[0].i;
    // Only show if the top turn is at least 3x the median cost (i.e. it's actually a spike)
    const sortedCosts = [...costs].sort((a, b) => a - b);
    const median = sortedCosts[Math.floor(sortedCosts.length / 2)];
    if (topIdx > 0 && sorted[0].c > median * 3 && sorted[0].c > 0.01) {
      inflectionIdx = topIdx;
    }
  }

  // Area gradient fill
  const gradient = ctx.createLinearGradient(0, padT, 0, padT + chartH);
  gradient.addColorStop(0, 'rgba(244,63,94,0.25)');
  gradient.addColorStop(1, 'rgba(99,102,241,0.05)');

  ctx.beginPath();
  costs.forEach((c, i) => {
    const x = padL + i * stepX;
    const y = padT + chartH - (c / maxCost) * chartH;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.lineTo(padL + (costs.length - 1) * stepX, padT + chartH);
  ctx.lineTo(padL, padT + chartH);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Line
  const lineGrad = ctx.createLinearGradient(padL, 0, padL + chartW, 0);
  lineGrad.addColorStop(0, '#6366F1');
  lineGrad.addColorStop(1, '#F43F5E');
  ctx.beginPath();
  costs.forEach((c, i) => {
    const x = padL + i * stepX;
    const y = padT + chartH - (c / maxCost) * chartH;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Dots
  costs.forEach((c, i) => {
    const x = padL + i * stepX;
    const y = padT + chartH - (c / maxCost) * chartH;
    const t = costs.length > 1 ? i / (costs.length - 1) : 0;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fillStyle = t < 0.5 ? '#6366F1' : '#F43F5E';
    ctx.fill();
  });

  // Inflection line
  if (inflectionIdx > 0) {
    const ix = padL + inflectionIdx * stepX;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ix, padT);
    ctx.lineTo(ix, padT + chartH);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#F59E0B';
    ctx.font = '600 10px Inter, system-ui';
    // Position label: keep it inside chart bounds
    const labelText = '$' + costs[inflectionIdx].toFixed(2) + ' — most expensive';
    const labelWidth = ctx.measureText(labelText).width;
    if (ix + labelWidth / 2 > w - padR) {
      ctx.textAlign = 'right';
      ctx.fillText(labelText, ix - 6, padT - 2);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(labelText, ix + 6, padT - 2);
    }
  }

  // X labels
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 10px Inter, system-ui';
  ctx.textAlign = 'center';
  const labelStep = Math.max(1, Math.floor(grouped.length / 8));
  costs.forEach((_, i) => {
    if (i % labelStep === 0 || i === costs.length - 1) {
      const x = padL + i * stepX;
      ctx.fillText(i + 1, x, padT + chartH + 16);
    }
  });

}

// Session insight/recommendation
function renderDrilldownInsight(grouped, session) {
  const insightBox = document.getElementById('turnChartInsight');
  const insightTitle = document.getElementById('turnChartInsightTitle');
  const insightBody = document.getElementById('turnChartInsightBody');

  const costs = grouped.map(g => g.cost);
  const totalCost = costs.reduce((a, b) => a + b, 0);
  const avgCost = costs.length > 0 ? totalCost / costs.length : 0;
  const maxTurnCost = Math.max(...costs);

  // Find the most expensive turn (same as chart)
  const sortedCosts = [...costs].sort((a, b) => a - b);
  const median = sortedCosts[Math.floor(sortedCosts.length / 2)];
  const topTurnIdx = costs.indexOf(maxTurnCost);
  const hasSpike = topTurnIdx > 0 && maxTurnCost > median * 3 && maxTurnCost > 0.01;

  let title = '', body = '', bg = '', border = '', color = '';

  if (hasSpike) {
    // Has an expensive spike - explain it and recommend /clear
    const spikeCost = maxTurnCost;
    title = `⚠️ Turn ${topTurnIdx + 1} cost $${spikeCost.toFixed(2)} — ${median > 0 ? (spikeCost / median).toFixed(0) + 'x' : 'far'} more than a typical turn`;
    body = `Median turn cost: $${median.toFixed(4)}. The spike at turn ${topTurnIdx + 1} happened because the context had grown large by that point. Running /clear before expensive turns resets the context and brings costs back down. Tip: if you notice Claude slowing down or you are switching to a different task, that is a good time to /clear.`;
    bg = 'linear-gradient(135deg,rgba(245,158,11,0.08),rgba(244,63,94,0.06))';
    border = 'rgba(245,158,11,0.15)';
    color = '#D97706';
  } else if (costs.length > 50) {
    // Long conversation, no big spike
    const lastQuarter = costs.slice(Math.floor(costs.length * 0.75));
    const lastQuarterAvg = lastQuarter.reduce((a, b) => a + b, 0) / lastQuarter.length;
    title = `ℹ️ ${costs.length} turns is a long conversation`;
    body = `Caching kept costs steady (avg ~$${avgCost.toFixed(4)}/turn), but the context window still grew large. Late turns averaged ~$${lastQuarterAvg.toFixed(4)}. Consider splitting into smaller conversations for better focus and lower risk of hitting context limits.`;
    bg = 'linear-gradient(135deg,rgba(99,102,241,0.06),rgba(99,102,241,0.02))';
    border = 'rgba(99,102,241,0.12)';
    color = '#6366F1';
  } else if (costs.length >= 3) {
    // Normal/healthy
    const totalTokens = session.totalTokens;
    const cacheRate = session.queries ? Math.round(session.queries.reduce((s, q) => s + (q.cacheReadTokens || 0), 0) / Math.max(1, totalTokens) * 100) : 0;
    title = `✅ This conversation was efficient`;
    body = `${costs.length} turns, avg ~$${avgCost.toFixed(4)}/turn, total ~$${totalCost.toFixed(2)} API-equivalent. ${cacheRate > 50 ? `Cache hit rate: ${cacheRate}% (good).` : cacheRate > 0 ? `Cache hit rate: ${cacheRate}%.` : ''} No issues detected.`;
    bg = 'linear-gradient(135deg,rgba(16,185,129,0.06),rgba(16,185,129,0.02))';
    border = 'rgba(16,185,129,0.12)';
    color = '#059669';
  } else {
    insightBox.style.display = 'none';
    return;
  }

  insightTitle.textContent = title;
  insightBody.textContent = body;
  insightBox.style.background = bg;
  insightBox.style.borderColor = border;
  insightTitle.style.color = color;
  insightBox.style.display = 'block';
}

// Drill-down
function openDrilldown(sessionId) {
  const session = DATA.sessions.find(s => s.sessionId === sessionId);
  if (!session) return;

  document.getElementById('drilldownTitle').textContent = session.firstPrompt.substring(0, 140);
  document.getElementById('drilldownMeta').textContent =
    `${formatDate(session.date)} · ${modelShort(session.model)} · ${session.queryCount} messages · ${fmt(session.totalTokens)} tokens`;

  const grouped = groupSessionQueries(session.queries);

  // Reset chart canvas before rendering
  const turnCanvas = document.getElementById('turnCostChart');
  turnCanvas.width = 0; turnCanvas.height = 0;
  turnCanvas.style.width = '0'; turnCanvas.style.height = '0';
  // Render per-turn cost chart
  renderTurnCostChart(grouped);

  // Session recommendation (always shown)
  renderDrilldownInsight(grouped, session);

  document.getElementById('queryList').innerHTML = grouped.map((q, i) => {
    const cont = q.continuations > 0 ? ` + ${q.continuations} tool uses` : '';
    const cached = q.cacheReadTokens || 0;
    return `<div class="query-item">
      <div class="query-num">${i + 1}</div>
      <div class="query-prompt">${escapeHtml(q.prompt.substring(0, 500))}</div>
      <div class="query-tokens-col">
        <div class="total">${fmt(q.totalTokens)}</div>
        <div class="detail">${fmt(q.inputTokens)} in / ${fmt(cached)} cached / ${fmt(q.outputTokens)} out${cont}</div>
      </div>
    </div>`;
  }).join('');

  const panel = document.getElementById('drilldown');
  panel.classList.add('open');
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeDrilldown() {
  document.getElementById('drilldown').classList.remove('open');
}

// Share Stats Card
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const test = line + (line ? ' ' : '') + word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
      lines++;
      if (lines >= 2) { ctx.fillText(line + '...', x, y); return; }
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y);
}

async function generateShareCard() {
  if (!DATA) return;
  const t = DATA.totals;

  await document.fonts.ready;

  const canvas = document.getElementById('shareCanvas');
  const ctx = canvas.getContext('2d');
  const W = 1200, H = 630;
  canvas.width = W; canvas.height = H;

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0F172A');
  bg.addColorStop(1, '#1E293B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle grid pattern
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  // Accent glow
  const glow = ctx.createRadialGradient(200, 100, 0, 200, 100, 400);
  glow.addColorStop(0, 'rgba(99,102,241,0.15)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Title
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 42px Inter, system-ui';
  ctx.fillText('My Claude Code Stats', 60, 80);

  // Date range
  if (t.dateRange) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 18px Inter, system-ui';
    ctx.fillText(`${t.dateRange.from} to ${t.dateRange.to}`, 60, 116);
  }

  // Top insight in amber
  const insights = DATA.insights || [];
  if (insights.length > 0) {
    ctx.fillStyle = '#F59E0B';
    ctx.font = '600 20px Inter, system-ui';
    wrapText(ctx, insights[0].title, 60, 160, W - 120, 28);
  }

  // 2x2 Stats grid
  const stats = [
    { label: 'Total Tokens', value: fmt(t.totalTokens) },
    { label: 'Conversations', value: fmtFull(t.totalSessions) },
    { label: 'Cache Hit Rate', value: ((t.cacheHitRate || 0) * 100).toFixed(0) + '%' },
    { label: 'Est. API Cost', value: '$' + (t.totalCost || 0).toFixed(2) },
  ];

  const gridY = 230;
  const cellW = (W - 120 - 40) / 2;
  const cellH = 160;

  stats.forEach((s, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 60 + col * (cellW + 40);
    const y = gridY + row * (cellH + 20);

    // Card background
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    roundedRect(ctx, x, y, cellW, cellH, 16);
    ctx.fill();

    // Border
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    roundedRect(ctx, x, y, cellW, cellH, 16);
    ctx.stroke();

    // Label
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 14px Inter, system-ui';
    ctx.fillText(s.label.toUpperCase(), x + 24, y + 36);

    // Value
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 48px Inter, system-ui';
    ctx.fillText(s.value, x + 24, y + 100);
  });

  // Branding footer
  const footerY = H - 50;
  ctx.fillStyle = '#64748B';
  ctx.font = '500 16px Inter, system-ui';
  ctx.fillText('claudespend.live', 60, footerY);

  ctx.fillStyle = '#475569';
  ctx.font = '500 14px Inter, system-ui';
  ctx.textAlign = 'right';
  ctx.fillText('npx claude-spend', W - 60, footerY);
  ctx.textAlign = 'left';

  // Show overlay
  document.getElementById('shareOverlay').classList.add('open');
}

function downloadShareCard() {
  const canvas = document.getElementById('shareCanvas');
  const link = document.createElement('a');
  link.download = 'claude-spend-stats.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function closeShareCard() {
  document.getElementById('shareOverlay').classList.remove('open');
}

fetchData();
window.addEventListener('resize', () => { if (DATA) { renderDailyChart(); renderModelChart(); } });
