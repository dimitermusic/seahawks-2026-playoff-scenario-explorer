import { getLock } from "../state/store.js";
import { esc } from "./format.js";

function branchStats(scenarios, reqs) {
  let prob = 0, pIn = 0;
  for (const sc of scenarios) {
    let ok = true;
    for (let i = 0; i < reqs.length; i++) {
      const [pos, val] = reqs[i];
      if (((sc.mask >>> pos) & 1) !== val) { ok = false; break; }
    }
    if (ok) { prob += sc.prob; pIn += sc.isIn * sc.prob; }
  }
  return { prob, p: prob > 0 ? pIn / prob : 0 };
}

export function renderClinchTree(container, { state, sim, games, onLock }) {
  const lockedGames = games.filter((g) => getLock(state, g.id) !== -1);
  // Top 3 highest-impact unlocked games that can change IN vs. OUT
  const pivots = games
    .map((g, pos) => ({ id: g.id, pos, g, swing: sim.impacts[pos], rel: sim.relevantMask[pos] === 1 }))
    .filter((x) => x.rel && getLock(state, x.id) === -1)
    .sort((a, b) => b.swing - a.swing)
    .slice(0, 3);

  const depth = pivots.length;
  const nodeW = 270, nodeH = 62, gapX = 86;
  const W = Math.max(540, 28 + (depth + 1) * nodeW + depth * gapX);
  const H = Math.max(150, (1 << depth) * (nodeH + 16) + 24);
  const nodes = [], edges = [];

  function build(d, reqs, y0, y1, title, pid, val) {
    const id = nodes.length, x = 14 + d * (nodeW + gapX), y = (y0 + y1) / 2;
    const st = d === 0 ? { prob: 1, p: sim.pIn } : branchStats(sim.scenarios, reqs);
    const pct = st.p * 100;
    const status = pct <= 0.0001 ? "0% · Eliminated" : pct >= 99.9999 ? "100% · Clinched" : `${pct.toFixed(1)}% make playoffs`;
    const stroke = pct <= 0.0001 ? "#ef4444" : pct >= 99.9999 ? "#22c55e" : "#f59e0b";
    const fill = pct <= 0.0001 ? "#281016" : pct >= 99.9999 ? "#0b2417" : "#241a0a";
    const meta = d === 0 ? "Current state" : `${(st.prob * 100).toFixed(1)}% chance to reach`;
    nodes.push({ id, x, y, title, status, meta, stroke, fill, pid, val });

    if (d < depth && pct > 0.0001 && pct < 99.9999) {
      const pv = pivots[d], mid = (y0 + y1) / 2;
      for (const side of [0, 1]) {
        const sub = branchStats(sim.scenarios, [...reqs, [pv.pos, side]]);
        if (sub.prob <= 0) continue;
        const wTeam = side === 1 ? pv.g.home : pv.g.away;
        const lTeam = side === 1 ? pv.g.away : pv.g.home;
        const cId = build(d + 1, [...reqs, [pv.pos, side]], side === 0 ? y0 : mid, side === 0 ? mid : y1, `${wTeam} beats ${lTeam}`, pv.id, side);
        edges.push({ from: id, to: cId, lbl: `${wTeam} W`, dy: side === 0 ? -8 : 14 });
      }
    }
    return id;
  }

  const rootTitle = lockedGames.length
    ? `Locked: ${lockedGames.map((g) => `${getLock(state, g.id) ? g.home : g.away}`).join(", ")}`
    : "Current reality";
  build(0, [], 12, H - 12, rootTitle, null, null);

  let svg = `<div class="tree-box"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
  for (const e of edges) {
    const p = nodes[e.from], c = nodes[e.to], x1 = p.x + nodeW, mx = (x1 + c.x) / 2;
    svg += `<path d="M ${x1} ${p.y} C ${mx} ${p.y}, ${mx} ${c.y}, ${c.x} ${c.y}" fill="none" stroke="#365382" stroke-width="1.6"/>`;
    svg += `<text x="${x1 + 8}" y="${p.y + e.dy}" fill="#bfd0ea" font-size="10.5" font-weight="600">${esc(e.lbl)}</text>`;
  }
  for (const n of nodes) {
    svg += `<g class="tree-node" data-pid="${n.pid ?? ""}" data-val="${n.val ?? ""}" transform="translate(${n.x},${n.y - nodeH / 2})">
      <rect width="${nodeW}" height="${nodeH}" rx="8" fill="${n.fill}" stroke="${n.stroke}" stroke-width="1.8"/>
      <text x="10" y="19" fill="#edf4ff" font-size="10.5" font-weight="700">${esc(n.title)}</text>
      <text x="10" y="38" fill="${n.stroke}" font-size="11.5" font-weight="800">${esc(n.status)}</text>
      <text x="10" y="54" fill="#93a8c8" font-size="10">${esc(n.meta)}</text>
    </g>`;
  }
  container.innerHTML = svg + `</svg></div>`;
  container.onclick = (ev) => {
    const el = ev.target.closest(".tree-node");
    if (!el || el.dataset.pid === "") return;
    onLock(Number(el.dataset.pid), Number(el.dataset.val));
  };
}
