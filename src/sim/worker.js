import { runSimulation } from "./engine.js";

self.onmessage = ({ data: { seq, ...params } }) => {
  const result = runSimulation(params);
  self.postMessage({ seq, ...result }, [
    result.seedCounts.buffer,
    result.impacts.buffer,
    result.winnersAll.buffer,
    result.wAll.buffer,
    result.lAll.buffer,
    result.clinchedArr.buffer,
    result.seaSeedArr.buffer,
    result.seaSlateArr.buffer,
  ]);
};
