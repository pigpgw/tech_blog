import { expect, it } from "vitest";
import { parseVirtualSheet } from "@/components/lab/virtualSheet";

it("전체 파싱은 모든 줄을 들고 있고, 읽고 버리면 한 행만 들고 있다", () => {
  const all = parseVirtualSheet({ mode: "worker", rows: 2_500 });
  const stream = parseVirtualSheet({ mode: "stream", rows: 2_500 });
  expect([all.rows, all.heldRows]).toEqual([2_500, 2_500]);
  expect([stream.rows, stream.heldRows]).toEqual([2_500, 1]);
});

it("미리보기는 100행에서 멈춘다", () => {
  const result = parseVirtualSheet({ mode: "preview", rows: 200_000 });
  expect(result.rows).toBe(100);
});
