import { isFinal } from "../state/store.js";
import { esc } from "./format.js";

function condCount(sim, gameCount, samples, predFn) {
  let n = 0;
  let cl = 0;
  for (let s = 0; s < samples; s++) {
    if (!predFn(s * gameCount)) continue;
    n++;
    cl += sim.clinchedArr[s];
  }
  return { n, cl, p: n ? cl / n : 0 };
}

export function renderClinchTree(container, { state, sim, games, pivotIds, samples, onLock }) {
  const gLen = games.length;
  const finalIds = games.filter((g) => isFinal(state, g.id));
  const lockedIds = games.filter((g) => !isFinal(state, g.id) && state.locks[g.id] !== -1);
  const remaining = pivotIds.filter((id) => !isFinal(state, id) && state.locks[id] === -1);

  const depth = remaining.length;
  const nodeW = 290;
  const nodeH = 66;
  const gapX = 96;
  const W = Math.max(540, 28 + (depth + 1) * nodeW + depth * gapX);
  const H = Math.max(156, (1 << depth) * (nodeH + 16) + 24);
  const nodes = [];
  const edges = [];

  function build(d, reqs, y0, y1, title, pid, val, parentP) {
    const id = nodes.length;
    const x = 14 + d * (nodeW + gapX);
    const y = (y0 + y1) / 2;
    const st =
      d === 0
        ? { n: samples, cl: sim.inCnt, p: sim.inCnt / samples }
        : condCount(sim, gLen, samples, (wOff) => {
            for (let i = 0; i < reqs.length; i++) {
              if (sim.winnersAll[wOff + reqs[i][0]] !== reqs[i][1]) return false;
            }
            return true;
          });

    const delta =
      d > 0 && parentP !== null && st.n > 0
        ? ` (${st.p - parentP >= 0 ? "+" : ""}${((st.p - parentP) * 100).toFixed(1)}pp)`
        : "";
    const status = st.n === 0 ? "0 / 0 in sample" : `${(st.p * 100).toFixed(1)}% share${delta}`;
    const stroke =
      st.n === 0 ? "#475569" : st.cl === st.n ? "#22c55e" : st.cl === 0 ? "#ef4444" : "#f59e0b";
    const fill =
      st.n === 0 ? "#0c1320" : st.cl === st.n ? "#0b2417" : st.cl === 0 ? "#281016" : "#241a0a";
    const meta = st.n ? `${st.cl.toLocaleString()} / ${st.n.toLocaleString()} worlds` : "Pruned";

    nodes.push({ id, x, y, title, status, meta, stroke, fill, pid, val });

    if (d < depth && st.n > 0) {
      const nextPid = remaining[d];
      const g = games[nextPid];
      const mid = (y0 + y1) / 2;

      for (const side of [0, 1]) {
        const sub = condCount(sim, gLen, samples, (wOff) => {
          for (let i = 0; i < reqs.length; i++) {
            if (sim.winnersAll[wOff + reqs[i][0]] !== reqs[i][1]) return false;
          }
          return sim.winnersAll[wOff + nextPid] === side;
        });
        if (sub.n > 0) {
          const wTeam = side === 1 ? g.home : g.away;
          const lTeam = side === 1 ? g.away : g.home;
          const cId = build(
            d + 1,
            [...reqs, [nextPid, side]],
            side === 0 ? y0 : mid,
            side === 0 ? mid : y1,
            `${g.wk} ${wTeam} over ${lTeam}`,
            nextPid,
            side,
            st.p,
          );
          edges.push({ from: id, to: cId, lbl: `${wTeam} W`, dy: side === 0 ? -8 : 14 });
        }
      }
    }
    return id;
  }

  const rootParts = [];
  if (finalIds.length) rootParts.push(`${finalIds.length} final`);
  if (lockedIds.length) {
    rootParts.push(
      `Locked: ${lockedIds.map((g) => `${g.wk} ${state.locks[g.id] ? g.home : g.away}`).join(", ")}`,
    );
  }
  build(0, [], 12, H - 12, rootParts.length ? rootParts.join(" · ") : "Current slate", null, null, null);

  let svg = `<div class="tree-box"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
  for (const e of edges) {
    const p = nodes[e.from];
    const c = nodes[e.to];
    const x1 = p.x + nodeW;
    const mx = (x1 + c.x) / 2;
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
  svg += `</svg></div>`;

  container.innerHTML = svg;
  container.onclick = (ev) => {
    const gEl = ev.target.closest(".tree-node");
    if (!gEl || gEl.dataset.pid === "") return;
    onLock(Number(gEl.dataset.pid), Number(gEl.dataset.val));
  };
}
