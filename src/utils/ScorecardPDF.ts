/**
 * ScorecardPDF.ts
 *
 * Generates a beautifully formatted single-page-optimised PDF scorecard.
 * Includes an SVG worm chart, batting & bowling tables, and fall-of-wickets.
 *
 * Dependencies: expo-print, expo-sharing
 */

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Match, Innings, BatsmanStats, BowlerStats, formatOvers, formatDismissal, calculateStrikeRate, calculateEconomy } from '../types/match';

// ─── Public Options ────────────────────────────────────────────────────────────

export interface ScorecardPDFOptions {
  team1Color?: string;
  team2Color?: string;
}

// ─── Fall-of-Wickets ──────────────────────────────────────────────────────────

interface FoWEntry { wicketNum: number; runs: number; batsmanName: string; over: string; }

function buildFallOfWickets(innings: Innings): FoWEntry[] {
  const entries: FoWEntry[] = [];
  let cumRuns = 0, legalBalls = 0, wicketCount = 0;
  const nameMap: Record<string, string> = {};
  innings.batsmen.forEach((b) => { nameMap[b.id] = b.name; });
  for (const ev of innings.ballEvents) {
    cumRuns += ev.runs + ev.extraRuns;
    if (ev.isLegal) legalBalls += 1;
    if (ev.isWicket && ev.outBatsmanId) {
      wicketCount += 1;
      const overNum = Math.floor((legalBalls - 1) / 6);
      const ballNum = ((legalBalls - 1) % 6) + 1;
      entries.push({ wicketNum: wicketCount, runs: cumRuns, batsmanName: nameMap[ev.outBatsmanId] ?? 'Unknown', over: `${overNum}.${ballNum}` });
    }
  }
  return entries;
}

// ─── Worm SVG builder ─────────────────────────────────────────────────────────

interface WormPoint { ball: number; runs: number; isWicket: boolean; }

function buildWormPoints(innings: Innings): WormPoint[] {
  const points: WormPoint[] = [{ ball: 0, runs: 0, isWicket: false }];
  let cumRuns = 0, legalBalls = 0;
  for (const ev of innings.ballEvents) {
    cumRuns += ev.runs + ev.extraRuns;
    if (ev.isLegal) legalBalls += 1;
    points.push({ ball: legalBalls, runs: cumRuns, isWicket: ev.isWicket });
  }
  return points;
}

function buildWormSVG(match: Match, t1Color: string, t2Color: string): string {
  const first = match.firstInnings;
  const second = match.secondInnings;
  if (!first) return '';

  const w1 = buildWormPoints(first);
  const w2 = second ? buildWormPoints(second) : [];
  const totalBalls = match.settings.totalOvers * 6;
  const maxB = Math.max(totalBalls, w1[w1.length - 1]?.ball ?? 0, w2.length > 0 ? w2[w2.length - 1]?.ball ?? 0 : 0);
  const maxRRaw = Math.max(20, w1[w1.length - 1]?.runs ?? 0, w2.length > 0 ? w2[w2.length - 1]?.runs ?? 0 : 0);
  const maxR = Math.ceil(maxRRaw / 10) * 10;

  const W = 680, H = 200, PL = 40, PT = 10, PR = 10, PB = 24;
  const dW = W - PL - PR, dH = H - PT - PB;

  const toX = (b: number) => PL + (b / maxB) * dW;
  const toY = (r: number) => PT + dH - (r / maxR) * dH;

  const makePath = (pts: WormPoint[]) => {
    if (pts.length < 2) return '';
    let d = `M ${toX(pts[0].ball)} ${toY(pts[0].runs)}`;
    for (let i = 1; i < pts.length; i++) d += ` L ${toX(pts[i].ball)} ${toY(pts[i].runs)}`;
    return d;
  };

  const runStep = maxR <= 60 ? 10 : maxR <= 120 ? 20 : maxR <= 200 ? 25 : 50;
  const overStep = match.settings.totalOvers <= 10 ? 1 : match.settings.totalOvers <= 20 ? 2 : 5;

  let gridH = '';
  for (let r = 0; r <= maxR; r += runStep) {
    const y = toY(r);
    gridH += `<line x1="${PL}" y1="${y}" x2="${PL + dW}" y2="${y}" stroke="#e2e8f0" stroke-width="${r === 0 ? 1.2 : 0.5}" ${r > 0 ? 'stroke-dasharray="3 3"' : ''} />`;
    gridH += `<text x="${PL - 5}" y="${y + 3}" font-size="8" fill="#94a3b8" text-anchor="end" font-family="monospace">${r}</text>`;
  }
  let gridV = '';
  for (let o = 0; o <= match.settings.totalOvers; o += overStep) {
    const x = toX(o * 6);
    gridV += `<line x1="${x}" y1="${PT}" x2="${x}" y2="${PT + dH}" stroke="#e2e8f0" stroke-width="${o === 0 ? 1.2 : 0.5}" ${o > 0 ? 'stroke-dasharray="3 3"' : ''} />`;
    gridV += `<text x="${x}" y="${PT + dH + 12}" font-size="8" fill="#94a3b8" text-anchor="middle" font-family="monospace">${o}</text>`;
  }

  const p1 = makePath(w1);
  const p2 = makePath(w2);

  const fill1 = p1 ? `<path d="${p1} L ${toX(w1[w1.length - 1].ball)} ${toY(0)} L ${PL} ${toY(0)} Z" fill="${t1Color}" opacity="0.12" />` : '';
  const fill2 = p2 ? `<path d="${p2} L ${toX(w2[w2.length - 1].ball)} ${toY(0)} L ${PL} ${toY(0)} Z" fill="${t2Color}" opacity="0.10" />` : '';
  const line1 = p1 ? `<path d="${p1}" fill="none" stroke="${t1Color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` : '';
  const line2 = p2 ? `<path d="${p2}" fill="none" stroke="${t2Color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />` : '';

  let wMarkers = '';
  for (const p of w1.filter(pt => pt.isWicket)) {
    const x = toX(p.ball), y = toY(p.runs);
    wMarkers += `<circle cx="${x}" cy="${y}" r="4" fill="white" stroke="${t1Color}" stroke-width="1.5" /><circle cx="${x}" cy="${y}" r="2" fill="${t1Color}" />`;
  }
  for (const p of w2.filter(pt => pt.isWicket)) {
    const x = toX(p.ball), y = toY(p.runs);
    wMarkers += `<circle cx="${x}" cy="${y}" r="4" fill="white" stroke="${t2Color}" stroke-width="1.5" /><circle cx="${x}" cy="${y}" r="2" fill="${t2Color}" />`;
  }

  const t1Name = first.battingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name;
  const t2Name = second ? (second.battingTeamId === match.teamA.id ? match.teamA.name : match.teamB.name) : '';

  const legend = `
    <rect x="${PL}" y="${H - 2}" width="18" height="3" rx="1.5" fill="${t1Color}" />
    <text x="${PL + 24}" y="${H + 2}" font-size="9" fill="#374151" font-weight="600">${escHtml(t1Name)} ${first.totalRuns}/${first.wickets}</text>
    ${second ? `<rect x="${W / 2}" y="${H - 2}" width="18" height="3" rx="1.5" fill="${t2Color}" /><text x="${W / 2 + 24}" y="${H + 2}" font-size="9" fill="#374151" font-weight="600">${escHtml(t2Name)} ${second.totalRuns}/${second.wickets}</text>` : ''}
  `;

  return `
    <div class="worm-box">
      <div class="worm-title">📈 Worm Chart</div>
      <svg viewBox="0 0 ${W} ${H + 10}" width="100%" xmlns="http://www.w3.org/2000/svg">
        <rect x="${PL}" y="${PT}" width="${dW}" height="${dH}" fill="#f8fafc" rx="3" />
        ${gridH}${gridV}
        ${fill1}${fill2}${line1}${line2}${wMarkers}
        <text x="${PL + dW / 2}" y="${PT + dH + 22}" font-size="8" fill="#94a3b8" text-anchor="middle">Overs</text>
        ${legend}
      </svg>
    </div>`;
}

// ─── HTML Generators ──────────────────────────────────────────────────────────

function escHtml(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function battingTableHTML(batsmen: BatsmanStats[], extras: Innings['extras'], totalRuns: number, wickets: number, overs: number, balls: number, color: string): string {
  const totalExtras = extras.wides + extras.noBalls + extras.byes + extras.legByes;
  const rows = batsmen.map((b) => {
    const sr = calculateStrikeRate(b.runs, b.balls).toFixed(1);
    const dismissal = b.isOut ? escHtml(formatDismissal(b)) : '<span class="not-out">not out</span>';
    const boldRuns = b.runs >= 50 ? `<strong>${b.runs}</strong>` : String(b.runs);
    return `<tr>
      <td class="pc"><span class="pn">${escHtml(b.name)}${!b.isOut ? ' <span class="ast">*</span>' : ''}</span><span class="dis">${dismissal}</span></td>
      <td class="n b" style="color:${color}">${boldRuns}</td>
      <td class="n">${b.balls}</td>
      <td class="n f">${b.fours}</td>
      <td class="n s">${b.sixes}</td>
      <td class="n m">${sr}</td>
    </tr>`;
  }).join('');

  return `<table class="sc">
    <thead><tr>
      <th class="ph">Batsman</th><th class="nh">R</th><th class="nh">B</th><th class="nh">4s</th><th class="nh">6s</th><th class="nh">SR</th>
    </tr></thead>
    <tbody>
      ${rows}
      <tr class="er"><td colspan="6" class="ec"><strong>Extras: ${totalExtras}</strong> <span class="ed">(nb ${extras.noBalls}, wd ${extras.wides}, b ${extras.byes}, lb ${extras.legByes})</span></td></tr>
      <tr class="tr"><td colspan="6" class="tc"><strong>Total: ${totalRuns}/${wickets}</strong> (${formatOvers(overs, balls)} ov)</td></tr>
    </tbody></table>`;
}

function bowlingTableHTML(bowlers: BowlerStats[], color: string): string {
  const rows = bowlers.map((bw) => {
    const eco = calculateEconomy(bw.runs, bw.overs, bw.balls).toFixed(2);
    const boldW = bw.wickets >= 3 ? `<strong style="color:${color}">${bw.wickets}</strong>` : String(bw.wickets);
    return `<tr>
      <td class="pc"><span class="pn">${escHtml(bw.name)}</span></td>
      <td class="n">${formatOvers(bw.overs, bw.balls)}</td><td class="n">${bw.maidens}</td>
      <td class="n">${bw.runs}</td><td class="n b">${boldW}</td><td class="n m">${eco}</td>
    </tr>`;
  }).join('');

  return `<table class="sc">
    <thead><tr>
      <th class="ph">Bowler</th><th class="nh">O</th><th class="nh">M</th><th class="nh">R</th><th class="nh">W</th><th class="nh">Eco</th>
    </tr></thead>
    <tbody>${rows}</tbody></table>`;
}

function fowHTML(fow: FoWEntry[], color: string): string {
  if (fow.length === 0) return '';
  const entries = fow.map(f => `<span class="fe"><span class="fw" style="color:${color}">${f.wicketNum}-${f.runs}</span> <span class="fi">(${escHtml(f.batsmanName)}, ${f.over})</span></span>`).join('<span class="fs">·</span>');
  return `<div class="fow"><div class="sh2">Fall of Wickets</div><div class="fl">${entries}</div></div>`;
}

function inningsHTML(innings: Innings, teamName: string, label: string, color: string): string {
  const fow = buildFallOfWickets(innings);
  return `
  <div class="inn">
    <div class="ib" style="background:linear-gradient(135deg,${color}15 0%,${color}08 100%);border-left:5px solid ${color};">
      <div class="im"><span class="il" style="color:${color}">${escHtml(label)}</span><span class="it">${escHtml(teamName)}</span></div>
      <div class="is" style="color:${color}">${innings.totalRuns}<span class="ss">/</span>${innings.wickets}<span class="io">(${formatOvers(innings.overs, innings.balls)} ov)</span></div>
    </div>
    <div class="sh">Batting</div>
    ${battingTableHTML(innings.batsmen, innings.extras, innings.totalRuns, innings.wickets, innings.overs, innings.balls, color)}
    <div class="sh" style="margin-top:12px">Bowling</div>
    ${bowlingTableHTML(innings.bowlers, color)}
    ${fowHTML(fow, color)}
  </div>`;
}

// ─── CSS ──────────────────────────────────────────────────────────────────────

function getCSS(t1: string, t2: string): string {
  return `
    @import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700;800&family=Barlow+Condensed:wght@400;600;700;800&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Barlow','Helvetica Neue',Arial,sans-serif;background:#fff;color:#1a1a2e;font-size:14px;line-height:1.5}

    .cover{background:linear-gradient(145deg,#0f172a 0%,#1e293b 60%,#0f3460 100%);color:#fff;padding:36px 40px 28px}
    .cb{font-family:'Barlow Condensed',sans-serif;font-size:11px;font-weight:700;letter-spacing:3px;color:#94a3b8;text-transform:uppercase;margin-bottom:12px}
    .cm{font-family:'Barlow Condensed',sans-serif;font-size:32px;font-weight:800;line-height:1.15}
    .cv{color:#64748b;font-size:20px;font-weight:400;padding:0 10px}
    .ca{color:${t1}} .cbb{color:${t2}}
    .cmt{margin-top:14px;display:flex;gap:24px;font-size:12px;color:#94a3b8;flex-wrap:wrap}
    .cmt span{display:flex;align-items:center;gap:4px} .cmt strong{color:#e2e8f0;font-weight:600}
    .rb{margin-top:14px;background:rgba(255,255,255,0.07);border-radius:8px;padding:10px 16px;font-size:15px;font-weight:700;color:#f0fdf4;border-left:4px solid ${t1}}

    .worm-box{padding:16px 40px 8px;page-break-inside:avoid}
    .worm-title{font-family:'Barlow Condensed',sans-serif;font-size:13px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#64748b;margin-bottom:8px}

    .inn{padding:16px 40px 12px;page-break-inside:avoid}
    .ib{border-radius:8px;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
    .im{display:flex;flex-direction:column}
    .il{font-family:'Barlow Condensed',sans-serif;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;opacity:0.85}
    .it{font-family:'Barlow Condensed',sans-serif;font-size:24px;font-weight:800;color:#1a1a2e}
    .is{font-family:'Barlow Condensed',sans-serif;font-size:40px;font-weight:800;letter-spacing:-1px}
    .ss{opacity:0.5;font-size:30px}
    .io{font-size:14px;font-weight:500;opacity:0.7;margin-left:6px}

    .sh{font-family:'Barlow Condensed',sans-serif;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#64748b;border-bottom:1px solid #e2e8f0;padding-bottom:4px;margin-bottom:0}

    .sc{width:100%;border-collapse:collapse;font-size:13px}
    .sc thead tr{background:#f8fafc}
    .sc thead th{padding:6px 8px;font-weight:700;font-size:11px;letter-spacing:0.5px;color:#64748b;text-align:left;border-bottom:2px solid #e2e8f0}
    .nh{text-align:center!important;width:42px}
    .sc tbody tr{border-bottom:1px solid #f1f5f9}
    td{padding:6px 8px;vertical-align:middle}
    .pc{max-width:220px}
    .pn{font-weight:600;color:#1a1a2e;display:block;font-size:13px}
    .dis{font-size:10.5px;color:#94a3b8;display:block;margin-top:1px;font-style:italic}
    .not-out{color:#22c55e;font-style:normal;font-weight:600} .ast{color:#22c55e}
    .n{text-align:center;font-family:'Barlow Condensed','Courier New',monospace;color:#374151;font-size:13px}
    .b{font-weight:700;color:#1a1a2e} .m{color:#9ca3af}
    .f{color:#3b82f6;font-weight:600} .s{color:#8b5cf6;font-weight:600}
    .er td,.tr td{background:#f8fafc;font-size:13px;padding:7px 8px}
    .ec{color:#374151} .ed{color:#9ca3af;margin-left:6px;font-weight:400}
    .tc{text-align:right;color:#1a1a2e}

    .fow{margin-top:10px;padding:10px 14px;background:#f8fafc;border-radius:6px;border:1px solid #e2e8f0;page-break-inside:avoid}
    .sh2{font-size:10px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#64748b;margin-bottom:6px}
    .fl{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
    .fe{font-size:11px;display:inline-flex;align-items:baseline;gap:3px}
    .fw{font-weight:800;font-family:'Barlow Condensed',monospace} .fi{color:#64748b;font-size:10px} .fs{color:#cbd5e1;margin:0 3px;font-size:13px}

    .pf{position:fixed;bottom:0;left:0;right:0;padding:6px 40px;display:flex;justify-content:space-between;align-items:center;border-top:1px solid #e2e8f0;font-size:9px;color:#9ca3af;background:#fff}
    .fl2{font-weight:700;color:#64748b;letter-spacing:1px;font-size:9px}

    @page{size:A4 portrait;margin:10mm 8mm 14mm 8mm}
    @media print{.inn{page-break-inside:avoid}}
  `;
}

// ─── Full HTML Doc ─────────────────────────────────────────────────────────────

function buildFullHTML(match: Match, t1Color: string, t2Color: string): string {
  const first = match.firstInnings;
  const second = match.secondInnings;
  const t1 = first ? (first.battingTeamId === match.teamA.id ? match.teamA : match.teamB) : null;
  const t2 = second ? (second.battingTeamId === match.teamA.id ? match.teamA : match.teamB) : null;
  const matchDate = new Date(match.createdAt).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const tossWinner = match.tossWinnerId ? (match.tossWinnerId === match.teamA.id ? match.teamA.name : match.teamB.name) : '—';

  const i1 = first && t1 ? inningsHTML(first, t1.name, '1st Innings', t1Color) : '';
  const i2 = second && t2 ? inningsHTML(second, t2.name, '2nd Innings', t2Color) : '';
  const worm = buildWormSVG(match, t1Color, t2Color);

  return `<!DOCTYPE html><html lang="en"><head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(match.teamA.name)} vs ${escHtml(match.teamB.name)} — Scorecard</title>
  <style>${getCSS(t1Color, t2Color)}</style></head><body>

  <div class="cover">
    <div>
      <div class="cb">🏏 Official Scorecard · CricketScorer</div>
      <div class="cm"><span class="ca">${escHtml(match.teamA.name)}</span><span class="cv">vs</span><span class="cbb">${escHtml(match.teamB.name)}</span></div>
    </div>
    <div class="cmt">
      <span>📅 <strong>${matchDate}</strong></span>
      <span>🎯 <strong>${match.settings.totalOvers} Overs</strong></span>
      <span>🪙 Toss: <strong>${escHtml(tossWinner)}</strong> chose to <strong>${match.tossDecision === 'bat' ? 'Bat' : 'Bowl'}</strong></span>
    </div>
    ${match.result ? `<div class="rb">🏆 ${escHtml(match.result.description)}</div>` : ''}
  </div>

  ${i1}${i2}${worm}

  <div class="pf"><span class="fl2">CRICKETSCORER</span><span>${escHtml(match.teamA.name)} vs ${escHtml(match.teamB.name)} · ${matchDate}</span></div>
</body></html>`;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function generateScorecardPDF(match: Match, options: ScorecardPDFOptions = {}): Promise<string> {
  const t1 = options.team1Color ?? '#22c55e';
  const t2 = options.team2Color ?? '#ef4444';
  const html = buildFullHTML(match, t1, t2);
  const { uri } = await Print.printToFileAsync({ html, base64: false });
  return uri;
}

/** Preview the PDF via the system print dialog (shows a preview). */
export async function previewScorecardPDF(match: Match, options: ScorecardPDFOptions = {}): Promise<void> {
  const t1 = options.team1Color ?? '#22c55e';
  const t2 = options.team2Color ?? '#ef4444';
  const html = buildFullHTML(match, t1, t2);
  await Print.printAsync({ html });
}

/** Generate PDF and open share sheet. */
export async function shareScorecardPDF(match: Match, options: ScorecardPDFOptions = {}): Promise<void> {
  const uri = await generateScorecardPDF(match, options);
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `${match.teamA.name} vs ${match.teamB.name} — Scorecard`, UTI: 'com.adobe.pdf' });
  } else {
    await Print.printAsync({ uri });
  }
}