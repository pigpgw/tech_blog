export const PARSING_MODES = {
  main: {
    label: "그냥 전부 읽기",
    keep: true,
    verdict:
      "공이 멈췄습니다. 데이터를 읽는 동안 화면도 함께 멈춥니다. 실제 82만 줄 엑셀에서는 약 20초 멈췄습니다.",
  },
  worker: {
    label: "Web Worker로 전부 읽기",
    keep: true,
    verdict:
      "공은 계속 움직입니다. 하지만 읽은 내용이 메모리에 모두 쌓여서, 파일이 더 크면 탭이 꺼질 수 있습니다.",
  },
  stream: {
    label: "Web Worker로 한 줄씩 읽고 버리기",
    keep: false,
    verdict: "공도 움직이고 메모리도 적게 씁니다.",
  },
  preview: {
    label: "앞 100줄만 읽기",
    keep: false,
    verdict: "필요한 만큼만 읽어서 바로 끝납니다.",
  },
} as const;
export type ParsingMode = keyof typeof PARSING_MODES;
export type ParsingRequest = { mode: ParsingMode; rows: number };
export type ParsingResult = {
  rows: number;
  /** 다 읽었을 때 메모리에 남아 있는 줄 수 */
  heldRows: number;
};

export const PREVIEW_ROWS = 100;
/** 비용 내역처럼 글자 2칸, 날짜 3칸, 금액 3칸 */
const COLUMNS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const isDate = (column: string) => column >= "C" && column <= "E";
const isAmount = (column: string) => column >= "F";
const BLOCK_ROWS = 1000;

// toLocaleString은 부를 때마다 변환기를 새로 만드는 브라우저가 있어 미리 만들어 둔다.
const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "medium",
  timeStyle: "medium",
});
const amountFormat = new Intl.NumberFormat("ko-KR");

/** 엑셀은 날짜와 금액을 숫자로 저장하므로, 화면에 보여 주려면 읽으면서 바꿔야 한다. */
const formatValue = (column: string, value: string): string => {
  if (isDate(column)) return dateFormat.format(Number(value));
  if (isAmount(column)) return amountFormat.format(Number(value));
  return value;
};

/** 엑셀 시트 XML과 같은 모양의 가상 데이터를 조금씩 만든다. */
const buildBlock = (from: number, count: number): string => {
  let xml = "";
  for (let row = from; row < from + count; row++) {
    xml += `<row r="${row}">`;
    for (const column of COLUMNS) {
      const value = isDate(column)
        ? Date.UTC(2026, 0, 1) + row * 60_000
        : isAmount(column)
          ? row * 1_300
          : `${column}-${row}`;
      xml += `<c r="${column}${row}"><v>${value}</v></c>`;
    }
    xml += "</row>";
  }
  return xml;
};

/** 메인 스레드와 Worker가 똑같이 쓰는 파싱. 다른 것은 어디서 돌고 무엇을 들고 있느냐뿐이다. */
export const parseVirtualSheet = (
  { mode, rows }: ParsingRequest,
  onProgress?: (rows: number) => void,
): ParsingResult => {
  const limit = mode === "preview" ? Math.min(PREVIEW_ROWS, rows) : rows;
  const kept: { address: string; value: string }[] = [];
  let read = 0;
  while (read < limit) {
    const xml = buildBlock(read + 1, Math.min(BLOCK_ROWS, limit - read));
    for (const row of xml.matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)) {
      for (const cell of (row[1] ?? "").matchAll(
        /<c r="([^"]+)"><v>([^<]*)<\/v><\/c>/g,
      )) {
        const address = cell[1] ?? "";
        const parsed = {
          address,
          value: formatValue(address.charAt(0), cell[2] ?? ""),
        };
        if (PARSING_MODES[mode].keep) kept.push(parsed);
      }
      read++;
    }
    onProgress?.(read);
  }
  return { rows: read, heldRows: kept.length / COLUMNS.length || 1 };
};
