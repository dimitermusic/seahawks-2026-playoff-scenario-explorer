import { getLock } from "../state/store.js";
import { esc } from "./format.js";

function condCount(sim, gLen, samples, predFn) {
  let n = 0, cl = 0;
  for (let s = 0; s < samples; s++) {
    if (!predFn(s * gLen)) continue;
    n++; cl += sim.clinchedArr[s];
  }
  return { n, cl, p: n ? cl / n : 0 };
}

export function renderClinchTree(container, { state, sim, games, pivotIds, samples, onLock }) {
  const gLen = games.length;
  const posById = new Map(games.map((g, i) => [g.id, i]));
  const lockedGames = games.filter((g) => getLock(state, g.id) !== -1);
  const remaining = pivotIds.filter((id) => getLock(state, id) === -1 && posById.has(id));

  const depth = remaining.length;
  const nodeW = 290, nodeH = 66, gapX = 96;
  const W = Math.max(540, 28 + (depth + 1) * nodeW + depth * gapX);
  const H = Math.max(156, (1 << depth) * (nodeH + 16) + 24);
  const nodes = [], edges = [];

  function build(d, reqs, y0, y1, title, pid, val, parentP) {
    const id = nodes.length, x = 14 + d * (nodeW + gapX), y = (y0 + y1) / 2;
    const st = d === 0
      ? { n: samples, cl: sim.inCnt, p: sim.inCnt / samples }
      : condCount(sim, gLen, samples, (wOff) => reqs.every(([p, v]) => sim.winnersAll[wOff + p] === v));
    const delta = d > 0 && parentP !== null && st.n > 0
      ? ` (${st.p - parentP >= 0 ? "+" : ""}${((st.p - parentP) * 100).toFixed(1)}%)` : "";
    const status = st.n === 0 ? "No matching sims" : `${(st.p * 100).toFixed(1)}% make it${delta}`;
    const stroke = st.n === 0 ? "#475569" : st.cl === st.n ? "#22c55e" : st.cl === 0 ? "#ef4444" : "#f59e0b";
    const fill = st.n === 0 ? "#0c1320" : st.cl === st.n ? "#0b2417" : st.cl === 0 ? "#281016" : "#241a0a";
    const meta = st.n ? `${st.cl.toLocaleString()} of ${st.n.toLocaleString()} sims` : "Didn't happen";
    nodes.push({ id, x, y, title, status, meta, stroke, fill, pid, val });

    if (d < depth && st.n > 0) {
      const nextId = remaining[d], nextPos = posById.get(nextId), g = games[nextPos], mid = (y0 + y1) / 2;
      for (const side of [0, 1]) {
        const sub = condCount(sim, gLen, samples, (wOff) =>
          reqs.every(([p, v]) => sim.winnersAll[wOff + p] === v) && sim.winnersAll[wOff + nextPos] === side,
        );
        if (sub.n > 0) {
          const wTeam = side === 1 ? g.home : g.away, lTeam = side === 1 ? g.away : g.home;
          const cId = build(d + 1, [...reqs, [nextPos, side]], side === 0 ? y0 : mid, side === 0 ? mid : y1, `${g.wk} · ${wTeam} beats ${lTeam}`, nextId, side, st.p);
          edges.push({ from: id, to: cId, lbl: `${wTeam} wins`, dy: side === 0 ? -8 : 14 });
        }
      }
    }
    return id;
  }

  const rootTitle = lockedGames.length
    ? `Your picks: ${lockedGames.map((g) => `${g.wk} ${getLock(state, g.id) ? g.home : g.away}`).join(", ")}`
    : games.length ? "All remaining games" : "Final standings";
  build(0, [], 12, H - 12, rootTitle, null, null, null);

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
      <text x="10" y="55" fill="#93a8c8" font-size="10">${esc(n.meta)}</text>
    </g>`;
  }
  container.innerHTML = svg + `</svg></div>`;
  container.onclick = (ev) => {
    const el = ev.target.closest(".tree-node");
    if (!el || el.dataset.pid === "") return;
    onLock(Number(el.dataset.pid), Number(el.dataset.val));
  };
}
