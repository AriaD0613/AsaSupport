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
      // متناسب با رده‌بندی جدید تماس‌ها (بالای ۹۰۰ خیلی خوب، ۶۵۰ تا ۹۰۰ خوب، ۵۰۰ تا ۶۵۰ متوسط، ۰ تا ۵۰۰ بد)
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
      // رده‌بندی جدید تماس‌ها: ۰ تا ۵۰۰ بد | ۵۰۰ تا ۶۵۰ متوسط | ۶۵۰ تا ۹۰۰ خوب | بالای ۹۰۰ خیلی خوب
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

  // تماس‌های «نیاز به پیگیری مجدد» دقیقاً مانند تماس موفق در رده‌بندی و امتیازدهی لحاظ می‌شوند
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

  if (isGoodOrAbove(monthlyTiers.goftino)) {
    categoryScores.goftino = monthlyCounts.goftino * 1 * nightMultiplier;
  }

  if (isGoodOrAbove(monthlyTiers.call_success)) {
    const rawSuccessPoints = byCategory.call_success.reduce((sum, item) => {
      const isCapitalTopic = item.payload?.topic === "جذب سرمایه و طرح ها";
      return sum + (isCapitalTopic ? 3 : 2);
    }, 0);
    categoryScores.call_success = rawSuccessPoints * nightMultiplier;

    const rawFollowupPoints = byCategory.call_followup.reduce((sum, item) => {
      const isCapitalTopic = item.payload?.topic === "جذب سرمایه و طرح ها";
      return sum + (isCapitalTopic ? 3 : 2);
    }, 0);
    categoryScores.call_followup = rawFollowupPoints * nightMultiplier;
  }

  if (isGoodOrAbove(monthlyTiers.capital)) {
    const blocksOf100M = Math.floor(monthlyCounts.capital / 100);
    categoryScores.capital = blocksOf100M * 5 * nightMultiplier;
  }

  if (isGoodOrAbove(monthlyTiers.kyc)) {
    categoryScores.kyc = monthlyCounts.kyc * (agent.is_night_shift ? 3 : 1);
  }

  if (isGoodOrAbove(monthlyTiers.ticket)) {
    categoryScores.ticket = monthlyCounts.ticket * 1 * nightMultiplier;
  }

  if (isGoodOrAbove(monthlyTiers.asashield)) {
    categoryScores.asashield = monthlyCounts.asashield * 3 * nightMultiplier;
  }

  const rawAccountCheck = byCategory.account_check.reduce((sum, item) => {
    const pts = ACCOUNT_CHECK_POINTS[item.payload?.pages_range] ?? 0;
    return sum + pts;
  }, 0);
  categoryScores.account_check = rawAccountCheck * nightMultiplier;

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
