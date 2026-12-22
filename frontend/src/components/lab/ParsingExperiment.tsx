"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  PARSING_MODES,
  parseVirtualSheet,
  type ParsingMode,
  type ParsingResult,
} from "./virtualSheet";

type WorkerMessage = { progress: number } | { result: ParsingResult };
type Measurement = ParsingResult & {
  mode: ParsingMode;
  seconds: number;
  frozen: number;
};

const rowOptions = [100_000, 500_000, 1_000_000];
const modes = Object.keys(PARSING_MODES) as ParsingMode[];
const format = (value: number) => value.toLocaleString("ko-KR");

export const ParsingExperiment = () => {
  const [mode, setMode] = useState<ParsingMode>("main");
  const [rows, setRows] = useState(500_000);
  const [clock, setClock] = useState(0);
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const [results, setResults] = useState<Measurement[]>([]);
  const longestGap = useRef(0);
  const worker = useRef<Worker | null>(null);
  const timeout = useRef(0);

  // 이 시계는 메인 스레드에서 움직인다. 메인 스레드가 막히면 함께 멈춘다.
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    let last = start;
    const timer = window.setInterval(() => {
      const now = performance.now();
      longestGap.current = Math.max(longestGap.current, now - last);
      last = now;
      setClock(now - start);
    }, 50);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(
    () => () => {
      window.clearTimeout(timeout.current);
      worker.current?.terminate();
    },
    [],
  );

  const run = () => {
    setRunning(true);
    setFailed(false);
    setProgress(0);
    setClock(0);
    // 공이 움직이는 것을 1초 보여 준 뒤 파싱을 시작해야 멈추는 순간이 보인다.
    timeout.current = window.setTimeout(() => {
      longestGap.current = 0;
      const start = performance.now();
      const finish = (result: ParsingResult) => {
        const seconds = (performance.now() - start) / 1000;
        setProgress(result.rows);
        // 막혔던 시계가 다시 돌아야 멈춘 시간을 알 수 있고, 공이 다시 움직이는 것도 보인다.
        timeout.current = window.setTimeout(() => {
          // 시계 간격(50ms)이 섞여 실제보다 길게 잡히므로 걸린 시간을 넘지 않게 한다.
          const frozen = Math.min(longestGap.current / 1000, seconds);
          setResults((previous) => [
            ...previous.filter((item) => item.mode !== mode),
            { ...result, mode, seconds, frozen },
          ]);
          setRunning(false);
        }, 1000);
      };
      if (mode === "main") {
        finish(parseVirtualSheet({ mode, rows }));
        return;
      }
      const current = new Worker(
        new URL("./virtualSheet.worker.ts", import.meta.url),
        { type: "module" },
      );
      worker.current = current;
      current.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
        if ("progress" in data) {
          setProgress(data.progress);
          return;
        }
        current.terminate();
        finish(data.result);
      };
      current.onerror = () => {
        current.terminate();
        setFailed(true);
        setRunning(false);
      };
      current.postMessage({ mode, rows });
    }, 1000);
  };

  const target = mode === "preview" ? 100 : rows;

  return (
    <section className="lab-parsing" aria-labelledby="parsing-title">
      <p className="eyebrow">EXPERIMENT 04 / LARGE DATA</p>
      <h2 id="parsing-title">내 브라우저는 멈출까?</h2>
      <p>
        날짜와 금액이 든 큰 표를 읽는 동안 화면이 멈추는지 확인해 보세요.
        실행하면 공이 움직입니다.
      </p>
      <div className="parsing-panel">
        <div className="parsing-controls">
          <fieldset disabled={running}>
            <legend>어떻게 읽을까요?</legend>
            {modes.map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="parsing-mode"
                  checked={mode === value}
                  onChange={() => {
                    setMode(value);
                    setProgress(0);
                    setClock(0);
                  }}
                />
                {PARSING_MODES[value].label}
              </label>
            ))}
          </fieldset>
          <label>
            크기{" "}
            <select
              value={rows}
              disabled={running}
              onChange={(event) => {
                setRows(Number(event.target.value));
                setResults([]);
                setProgress(0);
                setClock(0);
              }}
            >
              {rowOptions.map((value) => (
                <option key={value} value={value}>
                  {value / 10_000}만 줄{value === 100_000 && " (휴대폰 권장)"}
                </option>
              ))}
            </select>
          </label>
          <button className="parsing-run" disabled={running} onClick={run}>
            {running ? "읽는 중…" : "실행하기"}
          </button>
        </div>
        <div className="parsing-screen">
          <div className="parsing-track" aria-hidden="true">
            {/* CSS 애니메이션은 메인 스레드가 막혀도 움직일 수 있어 시계 값으로 직접 옮긴다. */}
            <span
              style={{
                left: `${50 + 50 * Math.sin((clock / 1000) * Math.PI)}%`,
              }}
            />
          </div>
          <progress value={progress} max={target} aria-label="읽은 줄" />
          <span>
            {format(progress)} / {format(target)}줄
          </span>
        </div>
      </div>
      <p role="status">
        {failed
          ? "실행하지 못했습니다. 다른 방법을 골라 주세요."
          : !running &&
            results.some((item) => item.mode === mode) &&
            PARSING_MODES[mode].verdict}
      </p>
      {results.length > 0 && (
        <div
          className="parsing-table"
          tabIndex={0}
          role="region"
          aria-label="실행 결과"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">방법</th>
                <th scope="col">화면 멈춤</th>
                <th scope="col">걸린 시간</th>
                <th scope="col">메모리에 쌓인 줄</th>
              </tr>
            </thead>
            <tbody>
              {modes.map((value) => {
                const item = results.find((result) => result.mode === value);
                return (
                  item && (
                    <tr key={value}>
                      <th scope="row">{PARSING_MODES[value].label}</th>
                      <td>
                        {item.frozen < 0.2
                          ? "없음"
                          : `${item.frozen.toFixed(1)}초`}
                      </td>
                      <td>
                        {item.seconds < 0.1
                          ? "0.1초 미만"
                          : `${item.seconds.toFixed(1)}초`}
                      </td>
                      <td>{format(item.heldRows)}줄</td>
                    </tr>
                  )
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Link
        className="lab-action"
        href="/blog/large-excel-parsing-browser-server"
      >
        실제 엑셀로 실험한 글 보기 <ArrowUpRight size={15} aria-hidden="true" />
      </Link>
    </section>
  );
};
