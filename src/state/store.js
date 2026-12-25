import { HISTORY_LIMIT } from "../config.js";

export const finalOf = (state, id) =>
  typeof state.finals[id]?.winner === "number" ? state.finals[id].winner : null;

export const isFinal = (state, id) => finalOf(state, id) !== null;

export function effectiveProb(state, game) {
  const fin = finalOf(state, game.id);
  if (fin !== null) return fin === 1 ? 1 : 0;
  const od = state.odds[game.id];
  if (od && typeof od.homeProb === "number") return od.homeProb;
  return game.homeProb;
}

export function getGameLine(state, game) {
  const fin = finalOf(state, game.id);
  if (fin !== null) return `Final · ${fin === 1 ? game.home : game.away}`;
  const od = state.odds[game.id];
  if (od && typeof od.homeSpread === "number") {
    return `${game.home} ${od.homeSpread > 0 ? `+${od.homeSpread}` : od.homeSpread}`;
  }
  return game.spread || "TBD";
}

export function getCounts(state, games) {
  let final = 0;
  let locked = 0;
  let spreads = 0;
  let tbds = 0;

  for (const g of games) {
    if (isFinal(state, g.id)) {
      final++;
    } else {
      if (state.locks[g.id] !== -1) locked++;
      if (typeof state.odds[g.id]?.homeSpread === "number" || g.spread) spreads++;
      else tbds++;
    }
  }
  return { open: games.length - final - locked, final, locked, spreads, tbds };
}

export function createStore({ gameCount, storageKey }) {
  const state = {
    finals: {},
    odds: {},
    locks: new Int8Array(gameCount).fill(-1),
    ui: { filter: "ALL", page: 0, sortByImpact: false },
  };

  let past = [];
  let future = [];
  const listeners = new Set();

  const snapshotModel = () => ({
    finals: structuredClone(state.finals),
    odds: structuredClone(state.odds),
    locks: Array.from(state.locks),
  });

  function applyModel(m) {
    if (!m || typeof m !== "object") return;
    state.finals = {};
    state.odds = {};
    state.locks.fill(-1);

    if (m.finals && typeof m.finals === "object") {
      for (const [k, v] of Object.entries(m.finals)) {
        const id = Number(k);
        if (Number.isInteger(id) && id >= 0 && id < gameCount && (v?.winner === 0 || v?.winner === 1)) {
          state.finals[id] = { winner: v.winner, observedAt: v.observedAt ?? Date.now() };
        }
      }
    }
    if (m.odds && typeof m.odds === "object") {
      for (const [k, v] of Object.entries(m.odds)) {
        const id = Number(k);
        if (Number.isInteger(id) && id >= 0 && id < gameCount && typeof v?.homeProb === "number") {
          state.odds[id] = {
            homeProb: v.homeProb,
            homeSpread: typeof v.homeSpread === "number" ? v.homeSpread : null,
            observedAt: v.observedAt ?? Date.now(),
          };
        }
      }
    }
    if (Array.isArray(m.locks)) {
      for (let i = 0; i < gameCount; i++) {
        const v = m.locks[i];
        state.locks[i] = i in state.finals ? -1 : v === 0 || v === 1 ? v : -1;
      }
    }
  }

  function persist() {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          model: snapshotModel(),
          ui: { ...state.ui },
          past: past.slice(-HISTORY_LIMIT),
          future: future.slice(-HISTORY_LIMIT),
        }),
      );
    } catch (_) {}
  }

  function emit(needsSim) {
    persist();
    for (const fn of listeners) fn(state, { needsSim });
  }

  function mutateModel(fn) {
    const prev = snapshotModel();
    const changed = fn();
    if (!changed) return false;
    past.push(prev);
    if (past.length > HISTORY_LIMIT) past = past.slice(-HISTORY_LIMIT);
    future = [];
    emit(true);
    return true;
  }

  return {
    getState: () => state,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    load() {
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed.model) applyModel(parsed.model);
        if (parsed.ui) {
          if (["ALL", "IN", "OUT"].includes(parsed.ui.filter)) state.ui.filter = parsed.ui.filter;
          if (Number.isInteger(parsed.ui.page) && parsed.ui.page >= 0) state.ui.page = parsed.ui.page;
          if (typeof parsed.ui.sortByImpact === "boolean") state.ui.sortByImpact = parsed.ui.sortByImpact;
        }
        past = Array.isArray(parsed.past) ? parsed.past.slice(-HISTORY_LIMIT) : [];
        future = Array.isArray(parsed.future) ? parsed.future.slice(-HISTORY_LIMIT) : [];
      } catch (_) {}
    },

    setLock(id, value) {
      if (isFinal(state, id)) return false;
      const next = value === 0 || value === 1 ? value : -1;
      return mutateModel(() => {
        if (state.locks[id] === next) return false;
        state.locks[id] = next;
        state.ui.page = 0;
        return true;
      });
    },

    resetLocks() {
      return mutateModel(() => {
        if (!state.locks.some((v) => v !== -1)) return false;
        state.locks.fill(-1);
        state.ui.page = 0;
        return true;
      });
    },

    applyFinals(staged) {
      return mutateModel(() => {
        let changed = false;
        for (const s of staged) {
          if (state.finals[s.id]?.winner === s.winner && state.locks[s.id] === -1) continue;
          state.finals[s.id] = { winner: s.winner, observedAt: s.observedAt };
          state.locks[s.id] = -1;
          changed = true;
        }
        if (changed) state.ui.page = 0;
        return changed;
      });
    },

    clearFinals() {
      return mutateModel(() => {
        if (Object.keys(state.finals).length === 0) return false;
        state.finals = {};
        state.ui.page = 0;
        return true;
      });
    },

    applyOdds(staged) {
      return mutateModel(() => {
        let changed = false;
        for (const s of staged) {
          if (isFinal(state, s.id)) continue;
          const prev = state.odds[s.id];
          if (prev && Math.abs(prev.homeProb - s.homeProb) < 1e-6 && prev.homeSpread === s.homeSpread) {
            continue;
          }
          state.odds[s.id] = {
            homeProb: s.homeProb,
            homeSpread: s.homeSpread,
            observedAt: s.observedAt,
          };
          changed = true;
        }
        return changed;
      });
    },

    undo() {
      if (!past.length) return false;
      future.push(snapshotModel());
      applyModel(past.pop());
      emit(true);
      return true;
    },

    redo() {
      if (!future.length) return false;
      past.push(snapshotModel());
      applyModel(future.pop());
      emit(true);
      return true;
    },

    setFilter(filter) {
      if (state.ui.filter === filter) return;
      state.ui.filter = filter;
      state.ui.page = 0;
      emit(false);
    },

    setPage(page) {
      const next = Math.max(0, page);
      if (state.ui.page === next) return;
      state.ui.page = next;
      emit(false);
    },

    toggleSortByImpact() {
      state.ui.sortByImpact = !state.ui.sortByImpact;
      emit(false);
    },
  };
}
