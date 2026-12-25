import { getLock } from "../state/store.js";
import { fmtRecord } from "./format.js";

export function renderScenariosTable(els, { state, sim, games, seaGames, seaIdx, tableTeamIdx, baseT, pageSize, samples }) {
  const { filter } = state.ui;
  const matched = [];
  for (let s = 0; s < samples; s++) {
    const cl = sim.clinchedArr[s];
    if (filter === "ALL" || (filter === "IN" && cl === 1) || (filter === "OUT" && cl === 0)) matched.push(s);
  }
  const pages = Math.max(1, Math.ceil(matched.length / pageSize));
  const page = Math.min(state.ui.page, pages - 1);
  const start = page * pageSize, slice = matched.slice(start, start + pageSize);
  const hasLocks = games.some((g) => getLock(state, g.id) !== -1);
  const posById = new Map(games.map((g, i) => [g.id, i]));

  els.pagePill.textContent = `Page ${page + 1} of ${pages} (${matched.length.toLocaleString()})`;
  els.prevPage.disabled = page <= 0;
  els.nextPage.disabled = page >= pages - 1;

  els.scenarioRows.innerHTML = slice.map((s) => {
    const isIn = sim.clinchedArr[s] === 1, seed = sim.seaSeedArr[s];
    const tOff = s * 16, wOff = s * games.length;
    const wins = sim.seaSlateArr[s];
    const recCells = tableTeamIdx.map((ti, idx) =>
      `<td class="${idx === 0 ? "sea" : ""}">${fmtRecord(sim.wAll[tOff + ti], sim.lAll[tOff + ti], baseT[ti])}</td>`,
    ).join("");
    const seaRes = seaGames.length
      ? seaGames.map((g) => {
          const hw = sim.winnersAll[wOff + posById.get(g.id)];
          const isHome = g.hIdx === seaIdx;
          const won = isHome ? hw === 1 : hw === 0;
          const txt = `${won ? "W" : "L"} ${isHome ? `vs ${g.away}` : `@ ${g.home}`}`;
          return getLock(state, g.id) !== -1 ? `<span class="lock-star">${txt}*</span>` : txt;
        }).join(" · ")
      : "—";
    return `<tr class="${hasLocks ? "locked-row" : ""}">
      <td style="color:${isIn ? "var(--green)" : "var(--red)"};font-weight:700">${isIn ? "IN" : "OUT"}</td>
      <td class="mono">${seed > 0 ? `#${seed}` : "—"}</td>
      <td class="mono">${seaGames.length ? `${wins}-${seaGames.length - wins}` : "—"}</td>
      ${recCells}
      <td class="mono">${seaRes}</td>
    </tr>`;
  }).join("");

  return { matched, page, pages };
}
