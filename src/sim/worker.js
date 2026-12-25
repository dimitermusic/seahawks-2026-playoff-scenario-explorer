import { runExactOrSim } from "./engine.js";

self.onmessage = ({ data }) => {
  const { seq, ...params } = data;
  try {
    const res = runExactOrSim(params, (prog) => {
      self.postMessage({ seq, type: "progress", done: prog.done, total: prog.total });
    });
    self.postMessage({ seq, type: "done", ...res });
  } catch (err) {
    console.error("Worker error:", err);
    self.postMessage({ seq, type: "error", error: err?.message || String(err) });
  }
};
