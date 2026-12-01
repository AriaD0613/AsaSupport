// تبدیل دقیق تقویم میلادی و شمسی (بدون وابستگی خارجی) + ساعت و تاریخ رسمی ایران (Asia/Tehran)

function div(a: number, b: number): number {
  return ~~(a / b);
}

function mod(a: number, b: number): number {
  return a - ~~(a / b) * b;
}

function jalCal(jy: number) {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
    2192, 2262, 2324, 2394, 2456, 3178,
  ];
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;

  for (let i = 1; i < bl; i += 1) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): { jy: number; jm: number; jd: number } {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  let jm: number;
  let jd: number;

  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31);
      jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    } else {
      k -= 186;
    }
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }

  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function toJalaali(gy: number, gm: number, gd: number) {
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(jy: number, jm: number, jd: number) {
  return d2g(j2d(jy, jm, jd));
}

export function isLeapJalaaliYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalaaliYear(jy) ? 30 : 29;
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

// تبدیل اعداد فارسی/عربی به انگلیسی برای ورودی کاربر
export function normalizeDigits(input: string): string {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  let out = input;
  for (let i = 0; i < 10; i++) {
    out = out.replaceAll(persian[i], String(i)).replaceAll(arabic[i], String(i));
  }
  return out;
}

// تبدیل YYYY/MM/DD شمسی به YYYY-MM-DD میلادی
export function parseJalaliToIso(jalaliStr: string): { iso: string; jalali: string } | null {
  const cleaned = normalizeDigits(jalaliStr).trim().replaceAll("-", "/");
  const match = cleaned.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return null;
  const jy = Number(match[1]);
  const jm = Number(match[2]);
  const jd = Number(match[3]);
  if (jy < 1300 || jy > 1500 || jm < 1 || jm > 12) return null;
  const maxDay = jalaaliMonthLength(jy, jm);
  if (jd < 1 || jd > maxDay) return null;
  const g = toGregorian(jy, jm, jd);
  return {
    iso: `${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}`,
    jalali: `${jy}/${pad2(jm)}/${pad2(jd)}`,
  };
}

export function isoToJalali(isoDate: string): string {
  const [gy, gm, gd] = isoDate.split("-").map(Number);
  if (!gy || !gm || !gd) return isoDate;
  const j = toJalaali(gy, gm, gd);
  return `${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`;
}

export function formatJalaliVerbose(jalaliStr: string): string {
  const cleaned = normalizeDigits(jalaliStr).trim();
  const parts = cleaned.split("/").map(Number);
  if (parts.length !== 3) return jalaliStr;
  const [jy, jm, jd] = parts;
  const mName = JALALI_MONTHS[jm - 1] || "";
  return `${jd} ${mName} ${jy}`;
}

// دریافت تاریخ و ساعت دقیق فعلی ایران (Asia/Tehran)
export function getTehranNow(): {
  tehranDate: string; // YYYY-MM-DD
  jalaliDate: string; // YYYY/MM/DD
  jalaliVerbose: string;
  tehranTime: string; // HH:MM:SS
  weekdayFa: string;
} {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }

  const gy = Number(map.year);
  const gm = Number(map.month);
  const gd = Number(map.day);
  const hour = map.hour === "24" ? "00" : map.hour;
  const tehranDate = `${gy}-${pad2(gm)}-${pad2(gd)}`;
  const tehranTime = `${hour}:${map.minute}:${map.second}`;

  const j = toJalaali(gy, gm, gd);
  const jalaliDate = `${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`;
  const jalaliVerbose = `${j.jd} ${JALALI_MONTHS[j.jm - 1]} ${j.jy}`;

  const weekdayFa = new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    weekday: "long",
  }).format(now);

  return { tehranDate, jalaliDate, jalaliVerbose, tehranTime, weekdayFa };
}

// بازه پیش‌فرض: از روز ۱ تا آخرین روز ماه شمسی جاری
export function getCurrentJalaliMonthRange() {
  const now = getTehranNow();
  const [jy, jm] = now.jalaliDate.split("/").map(Number);
  const lastDay = jalaaliMonthLength(jy, jm);
  const startJalali = `${jy}/${pad2(jm)}/01`;
  const endJalali = `${jy}/${pad2(jm)}/${pad2(lastDay)}`;
  const startParsed = parseJalaliToIso(startJalali)!;
  const endParsed = parseJalaliToIso(endJalali)!;
  return {
    startJalali: startParsed.jalali,
    endJalali: endParsed.jalali,
    startIso: startParsed.iso,
    endIso: endParsed.iso,
  };
}

// تبدیل مقدار عددی جذب سرمایه (1 = یک میلیون، 1000 = یک میلیارد) به متن فارسی خوانا
export function formatCapitalMillions(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "۰ تومان";
  const rounded = Math.round(value * 1000) / 1000;
  const billions = Math.floor(rounded / 1000);
  const remMillions = rounded - billions * 1000;
  const wholeMillions = Math.floor(remMillions);
  const thousands = Math.round((remMillions - wholeMillions) * 1000);

  const parts: string[] = [];
  if (billions > 0) parts.push(`${billions.toLocaleString("fa-IR")} میلیارد`);
  if (wholeMillions > 0) parts.push(`${wholeMillions.toLocaleString("fa-IR")} میلیون`);
  if (thousands > 0) parts.push(`${thousands.toLocaleString("fa-IR")} هزار`);

  if (parts.length === 0) return "۰ تومان";
  return `${parts.join(" و ")} تومان`;
}
