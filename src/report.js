// Builds a self-contained HTML holiday plan. It opens in any browser and can be
// printed or saved as PDF from there, so nothing is lost to PDF font limits.

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const STYLES = `
  :root { --ink:#1c1917; --muted:#78716c; --line:#e7e5e4; --bg:#faf9f6; --card:#fff;
    --leave:#047857; --stretch:#a7f3d0; --bank:#fbbf24; --perk:#38bdf8; --weekend:#e7e5e4;
    --home:#fda4af; --suggest:#a78bfa; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--ink);
    font:14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 960px; margin: 0 auto; padding: 32px 16px 48px; }
  header { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; flex-wrap:wrap; }
  h1 { margin:0; font-size:26px; letter-spacing:-0.02em; }
  h2 { font-size:13px; text-transform:uppercase; letter-spacing:0.08em; color:var(--muted); margin:32px 0 12px; }
  .sub { color:var(--muted); margin:4px 0 0; }
  .print { border:1px solid var(--line); background:var(--card); border-radius:8px; padding:8px 14px;
    font:inherit; cursor:pointer; }
  .stats { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:12px; margin-top:24px; }
  .stat { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:14px 16px; }
  .stat .label { font-size:12px; color:var(--muted); }
  .stat .value { font-size:24px; font-weight:600; }
  .stat .note { font-size:12px; color:var(--muted); }
  .table-wrap { overflow-x:auto; background:var(--card); border:1px solid var(--line); border-radius:14px; }
  table { width:100%; border-collapse:collapse; }
  th, td { text-align:left; padding:10px 12px; border-bottom:1px solid var(--line); vertical-align:top; }
  th { font-size:12px; color:var(--muted); font-weight:500; white-space:nowrap; }
  tr:last-child td { border-bottom:none; }
  td.num, th.num { text-align:right; white-space:nowrap; }
  tfoot td { font-weight:600; border-top:1px solid var(--line); }
  .pill { display:inline-block; font-size:11px; padding:1px 8px; border-radius:999px; background:#f5f5f4; color:#57534e; }
  .pill.long { background:#ede9fe; color:#5b21b6; }
  .pill.short { background:#e0f2fe; color:#075985; }
  .pill.wedding { background:#ffe4e6; color:#9f1239; }
  .muted { color:var(--muted); font-size:12px; }
  .empty { background:var(--card); border:1px dashed var(--line); border-radius:14px; padding:16px; color:var(--muted); }
  .legend { display:flex; flex-wrap:wrap; gap:12px; font-size:12px; color:var(--muted); margin-bottom:12px; }
  .legend i { display:inline-block; width:10px; height:10px; border-radius:3px; margin-right:5px; vertical-align:-1px; }
  .months { display:grid; grid-template-columns:repeat(auto-fill, minmax(200px, 1fr)); gap:12px; }
  .month { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:10px; }
  .month h3 { margin:0 0 6px; font-size:12px; }
  .grid { display:grid; grid-template-columns:repeat(7, 1fr); gap:2px; text-align:center; font-size:11px; }
  .grid .dow { color:var(--muted); font-size:10px; }
  .grid span { padding:3px 0; border-radius:4px; }
  .d-leave { background:var(--leave); color:#fff; font-weight:600; }
  .d-stretch { background:var(--stretch); }
  .d-bank { background:var(--bank); font-weight:600; }
  .d-perk { background:var(--perk); font-weight:600; }
  .d-weekend { background:var(--weekend); color:var(--muted); }
  .d-home { background:var(--home); font-weight:600; }
  .d-suggest { background:var(--suggest); font-weight:600; }
  footer { margin-top:32px; color:var(--muted); font-size:12px; }
  @media print {
    body { background:#fff; }
    .print { display:none; }
    main { padding:0; }
    .month, .stat, .table-wrap { break-inside:avoid; }
    * { -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  }
`;

function tripTable(trips, currency, tierLabel) {
  if (trips.length === 0) return '<div class="empty">No holidays booked yet.</div>';
  const rows = trips
    .map(
      (t) => `<tr>
        <td><strong>${esc(t.title)}</strong><br><span class="pill ${esc(t.pillClass)}">${esc(t.kindLabel)}</span></td>
        <td>${esc(t.leaveRange)}</td>
        <td>${esc(t.breakRange)}<br><span class="muted">${t.totalDays} days off</span></td>
        <td>${esc(t.destination)}<br><span class="muted">${esc(t.tripTypeLabel)}</span></td>
        <td class="num">${t.isEngagement ? '<span class="muted">not leave</span>' : t.leave}</td>
        <td class="num">${t.isEngagement ? '' : `${esc(currency)}${t.cost.toLocaleString()}`}</td>
      </tr>`
    )
    .join('');
  const totalLeave = trips.reduce((acc, t) => acc + (t.isEngagement ? 0 : t.leave), 0);
  const totalCost = trips.reduce((acc, t) => acc + (t.isEngagement ? 0 : t.cost), 0);
  return `<div class="table-wrap"><table>
    <thead><tr><th>Trip</th><th>Leave booked</th><th>Full break</th><th>Where</th>
      <th class="num">Leave days</th><th class="num">Est. cost (${esc(tierLabel)})</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot><tr><td colspan="4">Total</td><td class="num">${totalLeave}</td>
      <td class="num">${esc(currency)}${totalCost.toLocaleString()}</td></tr></tfoot>
  </table></div>`;
}

function suggestionTable(items, emptyText) {
  if (items.length === 0) return `<div class="empty">${esc(emptyText)}</div>`;
  const rows = items
    .map(
      (s) => `<tr>
        <td><strong>${esc(s.title)}</strong>${s.kind ? `<br><span class="pill ${esc(s.kind)}">${s.kind === 'long' ? 'Long break' : 'Short break'}</span>` : ''}</td>
        <td>${esc(s.leaveRange)}</td>
        <td>${esc(s.breakRange)}</td>
        <td class="num">${s.leaveNeeded}</td>
        <td class="num">${s.totalOff}</td>
        <td class="num">${s.ratio}x</td>
      </tr>`
    )
    .join('');
  return `<div class="table-wrap"><table>
    <thead><tr><th>Idea</th><th>Book leave</th><th>Full break</th>
      <th class="num">Leave days</th><th class="num">Days off</th><th class="num">Return</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

function calendar(months) {
  const legend = [
    ['leave', 'Leave'],
    ['stretch', 'Weekend in a break'],
    ['bank', 'Bank holiday'],
    ['perk', 'Company day'],
    ['weekend', 'Weekend'],
    ['home', 'Home engagement'],
    ['suggest', 'Suggested leave'],
  ]
    .map(([k, label]) => `<span><i class="d-${k}"></i>${label}</span>`)
    .join('');
  const body = months
    .map((m) => {
      const blanks = '<span></span>'.repeat(m.leadingBlanks);
      const cells = m.days
        .map(
          (d) =>
            `<span class="${d.kind ? `d-${d.kind}` : ''}" title="${esc(d.label)}">${d.day}</span>`
        )
        .join('');
      return `<div class="month"><h3>${esc(m.name)}</h3><div class="grid">
        ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span class="dow">${x}</span>`).join('')}
        ${blanks}${cells}</div></div>`;
    })
    .join('');
  return `<div class="legend">${legend}</div><div class="months">${body}</div>`;
}

export function buildReportHtml(report) {
  const { year, countryName, currency, tierLabel, stats, trips, mixPlan, bridges, months } = report;
  const statCards = stats
    .map(
      (s) => `<div class="stat"><div class="label">${esc(s.label)}</div>
        <div class="value">${esc(s.value)}</div>${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}</div>`
    )
    .join('');
  const generated = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Holiday plan ${year} · Holidays maximiser</title>
<style>${STYLES}</style>
</head>
<body>
<main>
  <header>
    <div>
      <h1>Holiday plan ${year}</h1>
      <p class="sub">${esc(countryName)} · generated ${esc(generated)}</p>
    </div>
    <button class="print" onclick="window.print()">Print or save as PDF</button>
  </header>
  <section class="stats">${statCards}</section>

  <h2>Booked holidays</h2>
  ${tripTable(trips, currency, tierLabel)}

  <h2>Suggested trip mix</h2>
  ${suggestionTable(mixPlan, 'Your trip mix is complete, or no free windows fit the leave left.')}

  <h2>Bridge opportunities still open</h2>
  ${suggestionTable(bridges, 'None. The best windows are already booked or dismissed.')}

  <h2>Year at a glance</h2>
  ${calendar(months)}

  <footer>Made with Holidays maximiser. Costs are rough estimates for planning only.</footer>
</main>
</body>
</html>`;
}

export function downloadHolidayReport(filename, report) {
  const html = buildReportHtml(report);
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
