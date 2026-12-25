import { finalOf, getGameLine, isFinal } from "../state/store.js";

export function renderGamesList(container, { state, sim, games }) {
  const list = games.map((g) => ({ g, swing: sim.impacts[g.id] }));

  if (state.ui.sortByImpact) {
    const groupRank = (id) => (isFinal(state, id) ? 2 : state.locks[id] !== -1 ? 1 : 0);
    list.sort(
      (a, b) =>
        groupRank(a.g.id) - groupRank(b.g.id) ||
        b.swing - a.swing ||
        a.g.id - b.g.id,
    );
  }

  container.innerHTML = list
    .map(({ g, swing }) => {
      const fin = finalOf(state, g.id);
      const l = state.locks[g.id];
      const impClass =
        fin !== null
          ? "final"
          : l !== -1
            ? "locked"
            : swing >= 8
              ? "imp-high"
              : swing >= 3
                ? "imp-med"
                : "imp-low";
      const badge =
        fin !== null ? "FINAL" : l !== -1 ? "LOCKED" : `${swing.toFixed(1)}% impact`;

      const btns =
        fin !== null
          ? `<button disabled class="${fin === 0 ? "active" : ""}">${g.away}</button>
             <button disabled class="${fin === 1 ? "active" : ""}">${g.home}</button>`
          : `<button data-id="${g.id}" data-v="0" class="${l === 0 ? "active" : ""}">${g.away}</button>
             <button data-id="${g.id}" data-v="1" class="${l === 1 ? "active" : ""}">${g.home}</button>
             <button data-id="${g.id}" data-v="-1" class="${l === -1 ? "active" : ""}">Any</button>`;

      return `<div class="game ${impClass}">
        <div>
          <div class="g-name">${g.wk} ${g.away} @ ${g.home}</div>
          <div class="g-meta">
            <span>${getGameLine(state, g)}</span>
            <span class="impact-badge">${badge}</span>
          </div>
        </div>
        <div class="btns">${btns}</div>
      </div>`;
    })
    .join("");
}
