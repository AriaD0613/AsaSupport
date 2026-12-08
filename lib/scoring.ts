export type ActivityCategory =
  | "goftino"
  | "call_success"
  | "call_followup"
  | "call_failed"
  | "capital"
  | "kyc"
  | "ticket"
  | "account_check"
  | "hash_check"
  | "withdraw_hash"
  | "account_charge"
  | "portfolio"
  | "asashield"
  | "misc";

export type TierLevel = "very_good" | "good" | "medium" | "bad" | "none";

export interface ActivityRecord {
  id: string;
  agent_id: string;
  category: ActivityCategory;
  payload: Record<string, string>;
  numeric_value: number;
  tehran_date: string;
  jalali_date: string;
  tehran_time: string;
  has_image?: boolean;
  created_at?: string;
}

export interface CategoryMeta {
  key: ActivityCategory;
  label: string;
  shortLabel: string;
  color: string;
  hasTier: boolean;
  monthlyOnlyTier?: boolean;
}

export const CATEGORIES: CategoryMeta[] = [
  { key: "goftino", label: "پاسخ‌دهی در گفتینو", shortLabel: "گفتینو", color: "#22c55e", hasTier: true },
  { key: "call_success", label: "تماس موفق با کاربر", shortLabel: "تماس موفق", color: "#3b82f6", hasTier: true },
  { key: "call_followup", label: "نیاز به پیگیری مجدد", shortLabel: "پیگیری مجدد", color: "#0ea5e9", hasTier: false },
  { key: "call_failed", label: "تماس ناموفق", shortLabel: "تماس ناموفق", color: "#64748b", hasTier: false },
  { key: "capital", label: "میزان جذب سرمایه", shortLabel: "جذب سرمایه", color: "#eab308", hasTier: true, monthlyOnlyTier: true },
  { key: "kyc", label: "بررسی احراز هویت", shortLabel: "احراز هویت", color: "#a855f7", hasTier: true },
  { key: "ticket", label: "پاسخ‌دهی به تیکت", shortLabel: "تیکت", color: "#06b6d4", hasTier: true },
  { key: "account_check", label: "بررسی حساب کاربر (جهت مغایرت)", shortLabel: "بررسی حساب", color: "#f97316", hasTier: false },
  { key: "hash_check", label: "بررسی هش کاربر", shortLabel: "بررسی هش", color: "#ec4899", hasTier: false },
  { key: "withdraw_hash", label: "ثبت هش برداشت کاربر", shortLabel: "هش برداشت", color: "#14b8a6", hasTier: false },
  { key: "account_charge", label: "شارژ حساب کاربر", shortLabel: "شارژ حساب", color: "#84cc16", hasTier: false },
  { key: "portfolio", label: "انجام سبدگردانی", shortLabel: "سبدگردانی", color: "#6366f1", hasTier: false },
  { key: "asashield", label: "تسک آساشیلد", shortLabel: "آساشیلد", color: "#ef4444", hasTier: true },
  { key: "misc", label: "تسک متفرقه", shortLabel: "متفرقه", color: "#8b5cf6", hasTier: false },
];

export const CATEGORY_MAP: Record<ActivityCategory, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.key, c])
) as Record<ActivityCategory, CategoryMeta>;

export const TIER_UI: Record<
  TierLevel,
  { label: string; bgClass: string; textClass: string; borderClass: string }
> = {
  very_good: {
    label: "خیلی خوب",
    bgClass: "bg-emerald-500/15",
    textClass: "text-emerald-600 dark:text-emerald-400",
    borderClass: "border-emerald-500/40",
  },
  good: {
    label: "خوب",
    bgClass: "bg-green-500/15",
    textClass: "text-green-600 dark:text-green-400",
    borderClass: "border-green-500/40",
  },
  medium: {
    label: "متوسط",
    bgClass: "bg-amber-500/15",
    textClass: "text-amber-600 dark:text-amber-400",
    borderClass: "border-amber-500/40",
  },
  bad: {
    label: "بد",
    bgClass: "bg-red-500/15",
    textClass: "text-red-600 dark:text-red-400",
    borderClass: "border-red-500/40",
  },
  none: {
    label: "بدون رده‌بندی",
    bgClass: "bg-zinc-500/10",
    textClass: "text-zinc-500 dark:text-zinc-400",
    borderClass: "border-zinc-500/20",
  },
};

export const ACCOUNT_CHECK_POINTS: Record<string, number> = {
  "0 تا 10 صفحه": 2,
  "بین 10 تا 30 صفحه": 4,
  "بین 30 تا 50 صفحه": 6,
  "بالای 50 صفحه": 8,
  "کاربر خیلی قدیمی": 10,
  "سایر": 2,
};

function normalizePersianText(input?: string): string {
  if (!input) return "";
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  let out = String(input);
  for (let i = 0; i < 10; i++) {
    out = out.replaceAll(persian[i], String(i)).replaceAll(arabic[i], String(i));
  }
  return out
    .replaceAll("ي", "ی")
    .replaceAll("ك", "ک")
    .replaceAll("\u200c", " ")
    .replace(/\s+/g, " ")
    .trim();
}

// محاسبه دقیق و بدون خطای امتیاز بخش بررسی حساب کاربر (گردش دارایی جهت مغایرت)
export function getAccountCheckPoints(pagesRange?: string, pagesOther?: string): number {
  const norm = normalizePersianText(pagesRange);
  if (!norm) return 0;

  if (norm.includes("قدیمی") || norm === "very_old") return 10;
  if (norm.includes("بالای 50") || norm === "50+") return 8;
  if ((norm.includes("30") && norm.includes("50")) || norm === "30-50") return 6;
  if ((norm.includes("10") && norm.includes("30")) || norm === "10-30") return 4;
  if ((norm.includes("0") && norm.includes("10")) || norm === "0-10") return 2;

  if (norm.includes("سایر")) {
    const otherNorm = normalizePersianText(pagesOther);
    if (otherNorm.includes("قدیمی")) return 10;
    const match = otherNorm.match(/\d+/);
    if (match) {
      const n = Number(match[0]);
      if (n > 50) return 8;
      if (n > 30) return 6;
      if (n > 10) return 4;
      return 2;
    }
    return 2;
  }

  const fallbackMatch = norm.match(/\d+/);
  if (fallbackMatch) {
    const n = Number(fallbackMatch[0]);
    if (n > 50) return 8;
    if (n > 30) return 6;
    if (n > 10) return 4;
    return 2;
  }

  return 0;
}

// حد نصاب روزانه «خوب» (هر تسک بیشتر از این تعداد در همان روز بلافاصله امتیاز روزانه می‌گیرد)
export const DAILY_GOOD_THRESHOLDS = {
  goftino: 30,       // بیش از 30 عدد در روز (از 31 به بالا)
  call_success: 22,  // بیش از 22 تماس در روز (متناظر با 650 در ماه؛ از 23 به بالا)
  kyc: 3,            // بیش از 3 عدد در روز (از 4 به بالا)
  ticket: 3,         // بیش از 3 عدد در روز (از 4 به بالا)
  asashield: 1,      // بیش از 1 عدد در روز (از 2 به بالا)
} as const;

export function getDailyTier(
  category: ActivityCategory,
  dailyCount: number,
  monthlyCount?: number
): TierLevel {
  switch (category) {
    case "goftino":
      if (dailyCount > 30) return "good";
      if (dailyCount >= 20) return "medium";
      return "bad";
    case "call_success":
      if (dailyCount > 30) return "very_good";
      if (dailyCount >= 22) return "good";
      if (dailyCount >= 17) return "medium";
      return "bad";
    case "kyc":
    case "ticket":
      if (dailyCount > 3) return "good";
      if (dailyCount >= 1) return "medium";
      return "bad";
    case "asashield":
      if (dailyCount > 1) return "very_good";
      if (dailyCount === 1) return "good";
      if (monthlyCount !== undefined && monthlyCount >= 15) return "medium";
      return "bad";
    default:
      return "none";
  }
}

export function getMonthlyTier(category: ActivityCategory, value: number): TierLevel {
  switch (category) {
    case "goftino":
      if (value > 900) return "good";
      if (value >= 700) return "medium";
      return "bad";
    case "call_success":
      // ۰ تا ۵۰۰ بد | ۵۰۰ تا ۶۵۰ متوسط | ۶۵۰ تا ۹۰۰ خوب | بالای ۹۰۰ خیلی خوب
      if (value > 900) return "very_good";
      if (value >= 650) return "good";
      if (value >= 500) return "medium";
      return "bad";
    case "capital":
      if (value > 1500) return "very_good";
      if (value >= 1200) return "good";
      if (value >= 800) return "medium";
      return "bad";
    case "kyc":
    case "ticket":
      if (value > 90) return "good";
      if (value >= 40) return "medium";
      return "bad";
    case "asashield":
      if (value > 26) return "very_good";
      if (value === 26) return "good";
      if (value >= 15) return "medium";
      return "bad";
    default:
      return "none";
  }
}

export function isGoodOrAbove(tier: TierLevel): boolean {
  return tier === "good" || tier === "very_good";
}

export interface EfficiencySlice {
  key: ActivityCategory;
  label: string;
  shortLabel: string;
  color: string;
  count: number;
  percent: number;
}

export interface AgentPerformanceSummary {
  agentId: string;
  displayName: string;
  username: string;
  isNightShift: boolean;
  rank: number;
  dailyCounts: Record<ActivityCategory, number>;
  monthlyCounts: Record<ActivityCategory, number>;
  monthlyEntryCounts: Record<ActivityCategory, number>;
  categoryScores: Record<ActivityCategory, number>;
  dailyTiers: Record<ActivityCategory, TierLevel>;
  monthlyTiers: Record<ActivityCategory, TierLevel>;
  autoScore: number;
  manualAdjustmentsSum: number;
  totalScore: number;
  totalActivitiesCount: number;
  todayActivitiesCount: number;
  efficiencyDonut: EfficiencySlice[];
}

function sortChronologically(items: ActivityRecord[]): ActivityRecord[] {
  return [...items].sort((a, b) => {
    const ta = a.created_at || `${a.tehran_date}T${a.tehran_time}`;
    const tb = b.created_at || `${b.tehran_date}T${b.tehran_time}`;
    return ta.localeCompare(tb);
  });
}

function groupByTehranDate(items: ActivityRecord[]): Map<string, ActivityRecord[]> {
  const map = new Map<string, ActivityRecord[]>();
  for (const item of items) {
    const list = map.get(item.tehran_date) || [];
    list.push(item);
    map.set(item.tehran_date, list);
  }
  return map;
}

export function calculateAgentPerformance(params: {
  agent: {
    id: string;
    display_name: string;
    username: string;
    is_night_shift: boolean;
  };
  activities: ActivityRecord[];
  todayTehranDate: string;
  manualAdjustmentsSum: number;
}): Omit<AgentPerformanceSummary, "rank"> {
  const { agent, activities, todayTehranDate, manualAdjustmentsSum } = params;
  const nightMultiplier = agent.is_night_shift ? 2 : 1;

  const dailyCounts = {} as Record<ActivityCategory, number>;
  const monthlyCounts = {} as Record<ActivityCategory, number>;
  const monthlyEntryCounts = {} as Record<ActivityCategory, number>;
  const categoryScores = {} as Record<ActivityCategory, number>;
  const byCategory = {} as Record<ActivityCategory, ActivityRecord[]>;

  for (const c of CATEGORIES) {
    dailyCounts[c.key] = 0;
    monthlyCounts[c.key] = 0;
    monthlyEntryCounts[c.key] = 0;
    categoryScores[c.key] = 0;
    byCategory[c.key] = [];
  }

  let todayActivitiesCount = 0;

  for (const act of activities) {
    if (!byCategory[act.category]) continue;
    byCategory[act.category].push(act);
    monthlyEntryCounts[act.category] += 1;

    const val = act.category === "capital" ? Number(act.numeric_value || 0) : 1;
    monthlyCounts[act.category] += val;

    if (act.tehran_date === todayTehranDate) {
      dailyCounts[act.category] += val;
      todayActivitiesCount += 1;
    }
  }

  const monthlyTiers = {} as Record<ActivityCategory, TierLevel>;
  const dailyTiers = {} as Record<ActivityCategory, TierLevel>;

  const effectiveCallDaily = dailyCounts.call_success + dailyCounts.call_followup;
  const effectiveCallMonthly = monthlyCounts.call_success + monthlyCounts.call_followup;

  for (const c of CATEGORIES) {
    if (c.key === "call_success") {
      monthlyTiers[c.key] = getMonthlyTier("call_success", effectiveCallMonthly);
      dailyTiers[c.key] = getDailyTier("call_success", effectiveCallDaily, effectiveCallMonthly);
    } else {
      monthlyTiers[c.key] = getMonthlyTier(c.key, monthlyCounts[c.key]);
      dailyTiers[c.key] = getDailyTier(c.key, dailyCounts[c.key], monthlyCounts[c.key]);
    }
  }

  // محاسبه امتیاز بخش‌های رده‌دار:
  // هم امتیاز روزانه (برای هر تسک بیشتر از حد نصاب خوب در هر روز) بلافاصله لحاظ می‌شود
  // و هم اگر مجموع ماه به حد نصاب خوب رسید، امتیاز کامل ماه اعمال می‌شود (بدون دوباره‌شماری).

  // ۱. پاسخ‌دهی در گفتینو
  const goftinoMonthlyFull = isGoodOrAbove(monthlyTiers.goftino)
    ? monthlyCounts.goftino * 1 * nightMultiplier
    : 0;
  let goftinoDailyBonus = 0;
  for (const dayList of groupByTehranDate(byCategory.goftino).values()) {
    const extra = Math.max(0, dayList.length - DAILY_GOOD_THRESHOLDS.goftino);
    goftinoDailyBonus += extra * 1 * nightMultiplier;
  }
  categoryScores.goftino = Math.max(goftinoMonthlyFull, goftinoDailyBonus);

  // ۲. تماس موفق + نیاز به پیگیری مجدد
  const callPoint = (item: ActivityRecord) =>
    normalizePersianText(item.payload?.topic) === "جذب سرمایه و طرح ها" ? 3 : 2;

  if (isGoodOrAbove(monthlyTiers.call_success)) {
    categoryScores.call_success =
      byCategory.call_success.reduce((sum, item) => sum + callPoint(item), 0) * nightMultiplier;
    categoryScores.call_followup =
      byCategory.call_followup.reduce((sum, item) => sum + callPoint(item), 0) * nightMultiplier;
  } else {
    let dailySuccessPts = 0;
    let dailyFollowupPts = 0;
    const allPositiveCalls = [...byCategory.call_success, ...byCategory.call_followup];
    for (const dayList of groupByTehranDate(allPositiveCalls).values()) {
      const ordered = sortChronologically(dayList);
      const excessCalls = ordered.slice(DAILY_GOOD_THRESHOLDS.call_success);
      for (const item of excessCalls) {
        const pts = callPoint(item) * nightMultiplier;
        if (item.category === "call_success") dailySuccessPts += pts;
        else if (item.category === "call_followup") dailyFollowupPts += pts;
      }
    }
    categoryScores.call_success = dailySuccessPts;
    categoryScores.call_followup = dailyFollowupPts;
  }

  // ۳. میزان جذب سرمایه (فقط ماهیانه)
  if (isGoodOrAbove(monthlyTiers.capital)) {
    const blocksOf100M = Math.floor(monthlyCounts.capital / 100);
    categoryScores.capital = blocksOf100M * 5 * nightMultiplier;
  }

  // ۴. بررسی احراز هویت (شیفت شب ۳ امتیاز، غیر شیفت شب ۱ امتیاز — در ۲ ضرب نمی‌شود)
  const kycUnit = agent.is_night_shift ? 3 : 1;
  const kycMonthlyFull = isGoodOrAbove(monthlyTiers.kyc) ? monthlyCounts.kyc * kycUnit : 0;
  let kycDailyBonus = 0;
  for (const dayList of groupByTehranDate(byCategory.kyc).values()) {
    const extra = Math.max(0, dayList.length - DAILY_GOOD_THRESHOLDS.kyc);
    kycDailyBonus += extra * kycUnit;
  }
  categoryScores.kyc = Math.max(kycMonthlyFull, kycDailyBonus);

  // ۵. پاسخ‌دهی به تیکت
  const ticketMonthlyFull = isGoodOrAbove(monthlyTiers.ticket)
    ? monthlyCounts.ticket * 1 * nightMultiplier
    : 0;
  let ticketDailyBonus = 0;
  for (const dayList of groupByTehranDate(byCategory.ticket).values()) {
    const extra = Math.max(0, dayList.length - DAILY_GOOD_THRESHOLDS.ticket);
    ticketDailyBonus += extra * 1 * nightMultiplier;
  }
  categoryScores.ticket = Math.max(ticketMonthlyFull, ticketDailyBonus);

  // ۶. تسک آساشیلد
  const asashieldMonthlyFull = isGoodOrAbove(monthlyTiers.asashield)
    ? monthlyCounts.asashield * 3 * nightMultiplier
    : 0;
  let asashieldDailyBonus = 0;
  for (const dayList of groupByTehranDate(byCategory.asashield).values()) {
    const extra = Math.max(0, dayList.length - DAILY_GOOD_THRESHOLDS.asashield);
    asashieldDailyBonus += extra * 3 * nightMultiplier;
  }
  categoryScores.asashield = Math.max(asashieldMonthlyFull, asashieldDailyBonus);

  // ۷. بررسی حساب کاربر (جهت مغایرت - گردش دارایی) — محاسبه دقیق و مقاوم به فرمت متن
  const rawAccountCheck = byCategory.account_check.reduce((sum, item) => {
    const pts = getAccountCheckPoints(item.payload?.pages_range, item.payload?.pages_other);
    return sum + pts;
  }, 0);
  categoryScores.account_check = rawAccountCheck * nightMultiplier;

  // ۸ تا ۱۲. بخش‌های بدون رده‌بندی (تماس ناموفق شامل امتیاز نمی‌شود)
  categoryScores.hash_check = monthlyCounts.hash_check * 1 * nightMultiplier;
  categoryScores.withdraw_hash = monthlyCounts.withdraw_hash * 1 * nightMultiplier;
  categoryScores.account_charge = monthlyCounts.account_charge * 1 * nightMultiplier;
  categoryScores.portfolio = monthlyCounts.portfolio * 2 * nightMultiplier;
  categoryScores.misc = monthlyCounts.misc * 3 * nightMultiplier;

  const autoScore = Object.values(categoryScores).reduce((a, b) => a + b, 0);
  const totalScore = Math.round((autoScore + manualAdjustmentsSum) * 100) / 100;

  const totalActivitiesCount = activities.length;
  const efficiencyDonut: EfficiencySlice[] = CATEGORIES.map((c) => {
    const count = monthlyEntryCounts[c.key];
    const percent =
      totalActivitiesCount > 0
        ? Math.round((count / totalActivitiesCount) * 1000) / 10
        : 0;
    return {
      key: c.key,
      label: c.label,
      shortLabel: c.shortLabel,
      color: c.color,
      count,
      percent,
    };
  })
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  return {
    agentId: agent.id,
    displayName: agent.display_name,
    username: agent.username,
    isNightShift: agent.is_night_shift,
    dailyCounts,
    monthlyCounts,
    monthlyEntryCounts,
    categoryScores,
    dailyTiers,
    monthlyTiers,
    autoScore,
    manualAdjustmentsSum,
    totalScore,
    totalActivitiesCount,
    todayActivitiesCount,
    efficiencyDonut,
  };
}

export function rankAgentSummaries(
  items: Omit<AgentPerformanceSummary, "rank">[]
): AgentPerformanceSummary[] {
  const sorted = [...items].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.totalActivitiesCount !== a.totalActivitiesCount) {
      return b.totalActivitiesCount - a.totalActivitiesCount;
    }
    return a.displayName.localeCompare(b.displayName, "fa");
  });
  return sorted.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}
