import { runExactOrSim } from "./engine.js";

self.onmessage = ({ data }) => {
  const { seq, ...params } = data;
  const res = runExactOrSim(params);
  self.postMessage({ seq, ...res });
};
