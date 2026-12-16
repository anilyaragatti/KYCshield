const tableBody = document.querySelector('#sessions-table-body');
const dashboardMessage = document.querySelector('#dashboard-message');
const labelFilter = document.querySelector('#filter-label');
const decisionFilter = document.querySelector('#filter-decision');
const previousButton = document.querySelector('#previous-page-btn');
const nextButton = document.querySelector('#next-page-btn');
const pageIndicator = document.querySelector('#page-indicator');
const sessionDrawer = document.querySelector('#session-drawer');
const drawerMessage = document.querySelector('#drawer-message');
let drawerReturnFocus = null;

let currentPage = 1;
let totalPages = 1;
let loading = false;

function formatDate(value) {
  try {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
  } catch (_error) {
    return '—';
  }
}

function formatDuration(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value < 0) return '—';
  const minutes = Math.floor(value / 60);
  const remaining = value % 60;
  return minutes ? `${minutes}m ${remaining}s` : `${remaining}s`;
}

function makeCell(content) {
  const cell = document.createElement('td');
  if (content instanceof Node) cell.append(content);
  else cell.textContent = content == null ? '—' : String(content);
  return cell;
}

function makeChip(text, className) {
  const chip = document.createElement('span');
  chip.className = `table-chip ${className}`;
  chip.textContent = text;
  return chip;
}

function makeSessionRow(session) {
  const row = document.createElement('tr');
  const sessionCell = document.createElement('td');
  const customerName = typeof session.customerName === 'string' ? session.customerName.trim() : '';
  if (customerName) {
    const customer = document.createElement('strong');
    customer.textContent = customerName;
    const shortId = document.createElement('span');
    shortId.className = 'table-session-id';
    shortId.textContent = session.roomId ? ` · ${session.roomId.slice(0, 8)}` : '';
    sessionCell.append(customer, shortId);
  } else {
    const shortId = document.createElement('strong');
    shortId.className = 'table-session-id';
    shortId.textContent = session.roomId ? session.roomId.slice(0, 8) : '—';
    sessionCell.append(shortId);
  }
  if (session.mockUsed) {
    const mock = document.createElement('span');
    mock.className = 'mock-tag';
    mock.textContent = 'MOCK';
    sessionCell.append(mock);
  }
  row.append(
    sessionCell,
    makeCell(formatDate(session.startedAt)),
    makeCell(formatDuration(session.durationSec))
  );

  const peakRisk = Number.isFinite(session.peakRisk) ? `${Math.round(session.peakRisk)} · ${session.finalLabel || 'Waiting'}` : '—';
  const riskTone = String(session.finalLabel || '').toLowerCase();
  row.append(makeCell(makeChip(peakRisk, `risk-${['low', 'medium', 'high'].includes(riskTone) ? riskTone : 'unknown'}`)));
  row.append(makeCell(session.virtualCamera ? 'Yes' : 'No'));

  const livenessNames = { pass: 'Pass', fail: 'Fail', timeout: 'Timeout', none: 'None' };
  const liveness = session.lastLiveness || 'none';
  row.append(makeCell(makeChip(livenessNames[liveness] || 'None', `liveness-${liveness}`)));
  const decision = session.decision || 'pending';
  row.append(makeCell(makeChip(decision, `decision-${decision}`)));

  const feedbackNames = { fraud: 'Fraud', false_alarm: 'False alarm' };
  const feedback = session.feedbackVerdict;
  row.append(makeCell(feedback ? makeChip(feedbackNames[feedback] || feedback, `feedback-${feedback}`) : '—'));

  const link = document.createElement('a');
  link.className = 'table-view-link';
  link.href = `/dashboard/sessions/${encodeURIComponent(session.roomId)}`;
  link.textContent = 'View';
  link.setAttribute('aria-haspopup', 'dialog');
  row.append(makeCell(link));
  return row;
}

async function loadStats() {
  try {
    const response = await fetch('/api/dashboard/stats', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Statistics are unavailable.');
    const stats = await response.json();
    document.querySelector('#stat-total').textContent = String(stats.total ?? 0);
    document.querySelector('#stat-high-risk').textContent = String(stats.highRisk ?? 0);
    document.querySelector('#stat-rejected').textContent = String(stats.rejected ?? 0);
    document.querySelector('#stat-average-risk').textContent = stats.avgPeakRisk == null ? '—' : `${Math.round(stats.avgPeakRisk)}`;
    document.querySelector('#stat-pending').textContent = String(stats.byDecision?.pending ?? 0);
    document.querySelector('#queue-high-risk').textContent = String(stats.highRisk ?? 0);
  } catch (_error) {
    dashboardMessage.textContent = 'Could not load dashboard statistics. Refresh to try again.';
  }
}

function setDrawerText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value == null || value === '' ? '—' : String(value);
}

function formatRisk(value) {
  return Number.isFinite(value) ? `${Math.round(value)}` : '—';
}

async function openSessionDrawer(roomId, trigger) {
  if (!sessionDrawer || !roomId) return;
  drawerReturnFocus = trigger;
  sessionDrawer.hidden = false;
  document.body.classList.add('drawer-open');
  drawerMessage.textContent = 'Loading session details…';
  sessionDrawer.querySelector('.drawer-close')?.focus();
  try {
    const response = await fetch(`/api/dashboard/sessions/${encodeURIComponent(roomId)}`, { headers: { Accept: 'application/json' } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Session details are unavailable.');
    const session = data.session || {};
    const summary = data.summary || {};
    setDrawerText('drawer-room-id', session.roomId || roomId);
    setDrawerText('drawer-peak-risk', formatRisk(summary.peakRisk));
    setDrawerText('drawer-average-risk', formatRisk(summary.avgRisk));
    setDrawerText('drawer-decision', session.decision || 'pending');
    setDrawerText('drawer-risk-label', summary.finalLabel || 'Waiting for data');
    setDrawerText('drawer-started', formatDate(session.startedAt || session.createdAt));
    setDrawerText('drawer-ended', formatDate(session.endedAt));
    setDrawerText('drawer-duration', formatDuration(summary.durationSec));
    setDrawerText('drawer-score-count', summary.scoreCount ?? 0);
    const camera = session.virtualCamera;
    setDrawerText('drawer-camera', camera?.flagged ? `Detected${camera.label ? ` · ${camera.label}` : ''}` : 'Not detected');
    const challenges = Array.isArray(data.challenges) ? data.challenges : [];
    const challengeCounts = challenges.reduce((counts, challenge) => {
      const result = ['pass', 'fail', 'timeout'].includes(challenge.result) ? challenge.result : 'other';
      counts[result] = (counts[result] || 0) + 1;
      return counts;
    }, {});
    setDrawerText('drawer-challenges', challenges.length ? `${challenges.length} · ${challengeCounts.pass || 0} pass, ${challengeCounts.fail || 0} fail, ${challengeCounts.timeout || 0} timeout` : 'None recorded');
    const reasonList = document.querySelector('#drawer-reasons');
    const reasons = Array.isArray(data.reasonCounts) ? data.reasonCounts : [];
    if (reasonList) {
      const items = reasons.map((reason) => {
        const item = document.createElement('li');
        item.textContent = `${reason.text || 'Risk signal'} · ${Number(reason.count) || 0}`;
        return item;
      });
      if (!items.length) {
        const item = document.createElement('li');
        item.textContent = 'No risk signals were recorded.';
        items.push(item);
      }
      reasonList.replaceChildren(...items);
    }
    const feedback = data.feedback;
    setDrawerText('drawer-feedback', feedback ? [feedback.verdict, feedback.note].filter(Boolean).join(' · ') : 'No analyst feedback recorded.');
    document.querySelector('#drawer-full-record').href = `/dashboard/sessions/${encodeURIComponent(roomId)}`;
    document.querySelector('#drawer-report').href = `/api/sessions/${encodeURIComponent(roomId)}/report.pdf`;
    drawerMessage.textContent = 'Session details loaded.';
  } catch (error) {
    drawerMessage.textContent = error.message || 'Could not load this session.';
  }
}

function closeSessionDrawer() {
  if (!sessionDrawer || sessionDrawer.hidden) return;
  sessionDrawer.hidden = true;
  document.body.classList.remove('drawer-open');
  if (drawerReturnFocus?.isConnected) drawerReturnFocus.focus();
}

async function loadSessions() {
  if (loading) return;
  loading = true;
  try {
    const params = new URLSearchParams({
      page: String(currentPage),
      limit: '10',
      label: labelFilter.value,
      decision: decisionFilter.value
    });
    const response = await fetch(`/api/dashboard/sessions?${params}`, { headers: { Accept: 'application/json' } });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || result.detail || 'Sessions are unavailable.');
    totalPages = Math.max(1, result.pages || 1);
    if (currentPage > totalPages) currentPage = totalPages;
    const rows = Array.isArray(result.sessions) ? result.sessions.map(makeSessionRow) : [];
    if (!rows.length) {
      const emptyRow = document.createElement('tr');
      const emptyCell = document.createElement('td');
      emptyCell.colSpan = 9;
      emptyCell.className = 'empty-table';
      emptyCell.textContent = 'No sessions match these filters.';
      emptyRow.append(emptyCell);
      rows.push(emptyRow);
    }
    tableBody.replaceChildren(...rows);
    pageIndicator.textContent = `Page ${currentPage} of ${totalPages} · ${result.total || 0} sessions`;
    previousButton.disabled = currentPage <= 1;
    nextButton.disabled = currentPage >= totalPages;
    dashboardMessage.textContent = '';
  } catch (error) {
    dashboardMessage.textContent = error.message || 'Could not load sessions.';
  } finally {
    loading = false;
  }
}

function refreshDashboard() {
  loadStats().catch(() => {});
  loadSessions().catch(() => {});
}

labelFilter.addEventListener('change', () => { currentPage = 1; loadSessions().catch(() => {}); });
decisionFilter.addEventListener('change', () => { currentPage = 1; loadSessions().catch(() => {}); });
previousButton.addEventListener('click', () => { if (currentPage > 1) { currentPage -= 1; loadSessions().catch(() => {}); } });
nextButton.addEventListener('click', () => { if (currentPage < totalPages) { currentPage += 1; loadSessions().catch(() => {}); } });
tableBody.addEventListener('click', (event) => {
  const link = event.target.closest('.table-view-link');
  if (!link) return;
  event.preventDefault();
  const roomId = decodeURIComponent(new URL(link.href).pathname.split('/').pop());
  openSessionDrawer(roomId, link).catch(() => {});
});
sessionDrawer?.addEventListener('click', (event) => { if (event.target.closest('[data-close-drawer]')) closeSessionDrawer(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeSessionDrawer(); });
document.querySelectorAll('.queue-filter').forEach((button) => {
  button.addEventListener('click', () => {
    currentPage = 1;
    labelFilter.value = button.dataset.riskFilter || 'all';
    decisionFilter.value = button.dataset.decisionFilter || 'all';
    loadSessions().catch(() => {});
  });
});

refreshDashboard();
window.setInterval(refreshDashboard, 10000);
