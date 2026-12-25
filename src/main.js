import { PAGE_SIZE, RNG_SEED, SAMPLES, STORAGE_KEY } from "./config.js";
import {
  BASE_C, BASE_L, BASE_T, BASE_W, DIV_LIST, DIV_OF, GAMES, SEA_IDX,
  TABLE_TEAM_CODES, TABLE_TEAM_IDX, TEAM_FULL_TO_CODE, normCode,
} from "./data/season2026.js";
import { fetchFinals } from "./services/finals.js";
import { fetchOdds } from "./services/odds.js";
import { createStore, deriveSlate, effectiveProb, getLock } from "./state/store.js";
import { renderClinchTree } from "./ui/clinchTree.js";
import { buildScenariosCsv, downloadCsv } from "./ui/format.js";
import { renderGamesList } from "./ui/gamesList.js";
import { renderScenariosTable } from "./ui/scenariosTable.js";
import { renderSummary } from "./ui/summary.js";

const $ = (id) => document.getElementById(id);
const els = {
  subHeader: $("subHeader"),
  btnOdds: $("btnOdds"), btnFinals: $("btnFinals"), btnUndo: $("btnUndo"), btnRedo: $("btnRedo"),
  btnReset: $("btnReset"), btnSortImpact: $("btnSortImpact"), syncPill: $("syncPill"),
  kClinch: $("kClinch"), kClinchSub: $("kClinchSub"),
  kDiv: $("kDiv"), kDivSub: $("kDivSub"),
  kWc: $("kWc"), kWcSub: $("kWcSub"),
  kLine: $("kLine"), kLineMeta: $("kLineMeta"),
  seedBar: $("seedBar"), seedLegend: $("seedLegend"),
  gamesList: $("gamesList"), treeBox: $("treeBox"), outcomeFilter: $("outcomeFilter"),
  prevPage: $("prevPage"), nextPage: $("nextPage"), pagePill: $("pagePill"),
  exportCsv: $("exportCsv"), scenarioRows: $("scenarioRows"),
};

const BASE_REC = { w: BASE_W, l: BASE_L, t: BASE_T, c: BASE_C };
const store = createStore({ storageKey: STORAGE_KEY });
const worker = new Worker(new URL("./sim/worker.js", import.meta.url), { type: "module" });
worker.onerror = (e) => { els.syncPill.textContent = `Error: ${e.message}`; console.error(e); };

let jobSeq = 0, latestSim = null, latestSlate = null, latestMatched = [], latestPage = 0, latestPages = 1;

function syncChrome(state) {
  els.btnUndo.disabled = !store.canUndo();
  els.btnRedo.disabled = !store.canRedo();
  els.outcomeFilter.value = state.ui.filter;
  els.btnSortImpact.textContent = state.ui.sortByImpact ? "Sort: By Impact" : "Sort: By Week";
  els.btnSortImpact.classList.toggle("active", state.ui.sortByImpact);
}

function render(state, sim, slate) {
  const seaGames = slate.games.filter((g) => g.aIdx === SEA_IDX || g.hIdx === SEA_IDX);
  const pivotIds = seaGames.map((g) => g.id);
  renderSummary(els, { state, sim, base: slate.base, seaGames, seaIdx: SEA_IDX, samples: SAMPLES });
  renderGamesList(els.gamesList, { state, sim, games: slate.games });
  renderClinchTree(els.treeBox, { state, sim, games: slate.games, pivotIds, samples: SAMPLES, onLock: (id, val) => store.setLock(id, val) });
  const meta = renderScenariosTable(els, {
    state, sim, games: slate.games, seaGames, seaIdx: SEA_IDX,
    tableTeamIdx: TABLE_TEAM_IDX, baseT: BASE_T, pageSize: PAGE_SIZE, samples: SAMPLES,
  });
  latestMatched = meta.matched; latestPage = meta.page; latestPages = meta.pages;
}

function scheduleSim(state) {
  latestSlate = deriveSlate(GAMES, BASE_REC, state.done);
  const seq = ++jobSeq;
  els.syncPill.textContent = "Updating...";
  worker.postMessage({
    seq, samples: SAMPLES, seed: RNG_SEED, base: latestSlate.base,
    locks: latestSlate.games.map((g) => getLock(state, g.id)),
    probs: latestSlate.games.map((g) => effectiveProb(state, g)),
    divList: DIV_LIST, divOf: Array.from(DIV_OF), seaIdx: SEA_IDX,
    gamesMeta: latestSlate.games.map((g) => ({ aIdx: g.aIdx, hIdx: g.hIdx, conf: g.conf, isDiv: g.isDiv })),
  });
}

worker.onmessage = ({ data }) => {
  if (data.seq !== jobSeq) return;
  latestSim = data;
  if (els.syncPill.textContent === "Updating...") els.syncPill.textContent = "";
  render(store.getState(), latestSim, latestSlate);
};

store.subscribe((state, { needsSim }) => {
  syncChrome(state);
  if (needsSim) scheduleSim(state);
  else if (latestSim && latestSlate) render(state, latestSim, latestSlate);
});

async function runSync(btn, label, task, onData) {
  btn.disabled = true; els.syncPill.textContent = label;
  try { els.syncPill.textContent = onData(await task()); }
  catch (err) { els.syncPill.textContent = `Error (${err.message})`; }
  finally { btn.disabled = false; }
}

els.gamesList.onclick = (ev) => {
  const btn = ev.target.closest("button[data-id]");
  if (btn && !btn.disabled) store.setLock(Number(btn.dataset.id), Number(btn.dataset.v));
};

els.btnOdds.onclick = () => runSync(els.btnOdds, "Updating odds...",
  () => fetchOdds({ games: latestSlate?.games || GAMES, teamMap: TEAM_FULL_TO_CODE }),
  (items) => { if (items.length) store.applyOdds(items); return items.length ? `Updated ${items.length} odds` : "No new odds"; });

els.btnFinals.onclick = () => runSync(els.btnFinals, "Checking scores...",
  () => fetchFinals({ games: latestSlate?.games || GAMES, normCode }),
  (items) => { if (items.length) store.applyFinals(items); return items.length ? `Removed ${items.length} final` : "No new finals"; });

els.btnSortImpact.onclick = () => store.toggleSortByImpact();
els.btnReset.onclick = () => store.resetLocks();
els.btnUndo.onclick = () => store.undo();
els.btnRedo.onclick = () => store.redo();
els.outcomeFilter.onchange = (e) => store.setFilter(e.target.value);
els.prevPage.onclick = () => store.setPage(Math.max(0, latestPage - 1));
els.nextPage.onclick = () => store.setPage(Math.min(latestPages - 1, latestPage + 1));
els.exportCsv.onclick = () => {
  if (!latestSim || !latestSlate || !latestMatched.length) return;
  const seaCount = latestSlate.games.filter((g) => g.aIdx === SEA_IDX || g.hIdx === SEA_IDX).length;
  downloadCsv("seahawks_2026_outcomes.csv", buildScenariosCsv({
    matched: latestMatched, sim: latestSim, state: store.getState(), games: latestSlate.games,
    seaCount, tableTeamIdx: TABLE_TEAM_IDX, tableTeamCodes: TABLE_TEAM_CODES, baseT: BASE_T, samples: SAMPLES,
  }));
};

store.load();
syncChrome(store.getState());
scheduleSim(store.getState());
