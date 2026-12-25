import { getGameLine, getLock } from "../state/store.js";
import { fmtRecord } from "./format.js";

export function renderGamesList(container, { state, sim, games, base }) {
  const shown = games
    .map((g, pos) => ({ g, pos, swing: sim.impacts[pos], rel: sim.relevantMask[pos] === 1 }))
    .filter(({ g, rel }) => rel || getLock(state, g.id) !== -1);

  if (!shown.length) {
    container.innerHTML = `<div class="pill" style="padding:12px">No remaining games can change whether Seattle makes the playoffs.</div>`;
    return 0;
  }

  if (state.ui.sortByImpact) {
    shown.sort((a, b) =>
      (getLock(state, a.g.id) !== -1 ? 1 : 0) - (getLock(state, b.g.id) !== -1 ? 1 : 0) ||
      b.swing - a.swing || a.g.id - b.g.id,
    );
  }

  container.innerHTML = shown.map(({ g, swing }) => {
    const l = getLock(state, g.id);
    const aRec = fmtRecord(base.w[g.aIdx], base.l[g.aIdx], base.t[g.aIdx]);
    const hRec = fmtRecord(base.w[g.hIdx], base.l[g.hIdx], base.t[g.hIdx]);
    const impClass = l !== -1 ? "locked" : swing >= 8 ? "imp-high" : swing >= 3 ? "imp-med" : "imp-low";
    const badge = l !== -1 ? "YOUR PICK" : `${swing.toFixed(1)}% swing`;
    const metaWhen = [g.when || g.wk, g.net].filter(Boolean).join(" · ");
    return `<div class="game ${impClass}">
      <div>
        <div class="g-name">${g.away} (${aRec}) @ ${g.home} (${hRec})</div>
        <div class="g-meta"><span>${metaWhen} · ${getGameLine(state, g)}</span><span class="impact-badge">${badge}</span></div>
      </div>
      <div class="btns">
        <button data-id="${g.id}" data-v="0" class="${l === 0 ? "active" : ""}">${g.away}</button>
        <button data-id="${g.id}" data-v="1" class="${l === 1 ? "active" : ""}">${g.home}</button>
        <button data-id="${g.id}" data-v="-1" ${l === -1 ? "disabled" : ""}>Clear</button>
      </div>
    </div>`;
  }).join("");

  return shown.length;
}
