import { getLock } from "../state/store.js";

export function renderScenariosTable(els, { state, sim, games, pageSize }) {
  const cols = games
    .map((g, pos) => ({ g, pos }))
    .filter(({ g, pos }) => sim.relevantMask[pos] === 1 || getLock(state, g.id) !== -1);

  els.scenarioHead.innerHTML = `<tr>
    <th>Likelihood</th>
    <th>Result</th>
    <th>Seed</th>
    ${cols.map(({ g }) => `<th title="${g.away} @ ${g.home}">${g.wk}<br>${g.away}@${g.home}</th>`).join("")}
  </tr>`;

  const { filter } = state.ui;
  const matched = sim.scenarios.filter((sc) =>
    filter === "ALL" || (filter === "IN" && sc.isIn === 1) || (filter === "OUT" && sc.isIn === 0),
  );
  const pages = Math.max(1, Math.ceil(matched.length / pageSize));
  const page = Math.min(state.ui.page, pages - 1);
  const start = page * pageSize, slice = matched.slice(start, start + pageSize);

  els.pagePill.textContent = `Page ${page + 1} of ${pages} (${matched.length.toLocaleString()})`;
  els.prevPage.disabled = page <= 0;
  els.nextPage.disabled = page >= pages - 1;
  els.tableCountPill.textContent = `${matched.length.toLocaleString()} exact scenarios · sorted by likelihood`;

  els.scenarioRows.innerHTML = slice.map((sc) => `<tr>
    <td class="mono">${(sc.prob * 100).toFixed(2)}%</td>
    <td style="color:${sc.isIn ? "var(--green)" : "var(--red)"};font-weight:700">${sc.isIn ? "IN" : "OUT"}</td>
    <td class="mono">${sc.seed > 0 ? `#${sc.seed}` : "—"}</td>
    ${cols.map(({ g, pos }) => {
      const winner = ((sc.mask >>> pos) & 1) === 1 ? g.home : g.away;
      return `<td class="mono">${getLock(state, g.id) !== -1 ? `<span class="lock-star">${winner}*</span>` : winner}</td>`;
    }).join("")}
  </tr>`).join("");

  return { matched, cols, page, pages };
}
