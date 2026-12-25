import { getCounts, getGameLine } from "../state/store.js";

const SEED_META = [
  { s: 1, label: "#1", color: "#22c55e" }, { s: 2, label: "#2", color: "#4ade80" },
  { s: 3, label: "#3", color: "#69be28" }, { s: 4, label: "#4", color: "#a3e635" },
  { s: 5, label: "#5", color: "#38bdf8" }, { s: 6, label: "#6", color: "#0ea5e9" },
  { s: 7, label: "#7", color: "#f59e0b" }, { s: 0, label: "OUT", color: "#ef4444" },
];

export function renderSummary(els, { state, sim, games, seaGames, samples }) {
  const counts = getCounts(state, games);
  const pIn = sim.inCnt / samples, pOut = sim.outCnt / samples;

  els.kClinch.textContent = `${(pIn * 100).toFixed(1)}%`;
  els.kClinchSub.textContent = `${sim.inCnt.toLocaleString()} / ${samples.toLocaleString()} worlds`;
  els.kPaths.textContent = samples.toLocaleString();
  els.kOpen.textContent = games.length ? `${counts.open} open · ${counts.locked} locked` : "Slate complete";
  els.kElim.textContent = `${(pOut * 100).toFixed(1)}%`;
  els.kElimSub.textContent = `${sim.outCnt.toLocaleString()} / ${samples.toLocaleString()} worlds`;
  els.coveragePill.textContent = `${counts.spreads} spreads · ${counts.tbds} TBD`;

  const nextSea = seaGames[0];
  els.kLine.textContent = nextSea ? getGameLine(state, nextSea) : "Done";
  els.kLineMeta.textContent = nextSea ? `${nextSea.wk} ${nextSea.away} @ ${nextSea.home}` : "No SEA games left";

  els.seedBar.innerHTML = SEED_META.map((m) => {
    const pct = (sim.seedCounts[m.s] / samples) * 100;
    return pct > 0 ? `<div class="seed-seg" style="width:${pct.toFixed(2)}%;background:${m.color}" title="${m.label}: ${pct.toFixed(1)}%">${pct >= 5 ? `${m.label} ${pct.toFixed(1)}%` : ""}</div>` : "";
  }).join("");

  els.seedLegend.innerHTML = SEED_META.map((m) => {
    const cnt = sim.seedCounts[m.s];
    return `<span><i class="dot" style="background:${m.color}"></i>${m.label}: <strong>${((cnt / samples) * 100).toFixed(1)}%</strong> (${cnt.toLocaleString()})</span>`;
  }).join("");
}
