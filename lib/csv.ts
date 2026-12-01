function escapeCsvCell(val: unknown): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

// افزودن UTF-8 BOM برای باز شدن بدون خطای حروف فارسی در اکسل ویندوز
export function buildPersianCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];
  return "\uFEFF" + lines.join("\r\n");
}
