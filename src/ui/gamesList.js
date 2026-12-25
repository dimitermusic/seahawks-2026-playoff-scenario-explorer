import { getGameLine, getLock } from "../state/store.js";

export function renderGamesList(container, { state, sim, games }) {
  if (!games.length) {
    container.innerHTML = `<div class="pill" style="padding:12px">All games complete.</div>`;
    return;
  }
  const list = games.map((g, pos) => ({ g, swing: sim.impacts[pos] }));
  if (state.ui.sortByImpact) {
    list.sort((a, b) =>
      (getLock(state, a.g.id) !== -1 ? 1 : 0) - (getLock(state, b.g.id) !== -1 ? 1 : 0) ||
      b.swing - a.swing || a.g.id - b.g.id,
    );
  }
  container.innerHTML = list.map(({ g, swing }) => {
    const l = getLock(state, g.id);
    const impClass = l !== -1 ? "locked" : swing >= 8 ? "imp-high" : swing >= 3 ? "imp-med" : "imp-low";
    const badge = l !== -1 ? "LOCKED" : `${swing.toFixed(1)}% impact`;
    return `<div class="game ${impClass}">
      <div>
        <div class="g-name">${g.wk} ${g.away} @ ${g.home}</div>
        <div class="g-meta"><span>${getGameLine(state, g)}</span><span class="impact-badge">${badge}</span></div>
      </div>
      <div class="btns">
        <button data-id="${g.id}" data-v="0" class="${l === 0 ? "active" : ""}">${g.away}</button>
        <button data-id="${g.id}" data-v="1" class="${l === 1 ? "active" : ""}">${g.home}</button>
        <button data-id="${g.id}" data-v="-1" class="${l === -1 ? "active" : ""}">Any</button>
      </div>
    </div>`;
  }).join("");
}
