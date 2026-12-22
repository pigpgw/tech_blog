import { parseVirtualSheet, type ParsingRequest } from "./virtualSheet";

self.onmessage = ({ data }: MessageEvent<ParsingRequest>) => {
  const result = parseVirtualSheet(data, (progress) =>
    self.postMessage({ progress }),
  );
  self.postMessage({ result });
};
