import { ActivityCategory } from "./scoring";
import { formatCapitalMillions } from "./jalali";

export const GOFTINO_STATUS_OPTIONS = ["کامل شده", "در دست پیگیری"] as const;

export const GOFTINO_TOPICS = [
  "مشخصات کاربری",
  "واریز و برداشت",
  "معامله",
  "طرح های سرمایه",
  "آساگلد",
  "بخش های مختلف سایت",
  "جشنواره ها و پاداش ها",
] as const;

export const CALL_TOPICS = [
  "احراز هویت",
  "ترغیب به شروع معاملات",
  "جذب سرمایه و طرح ها",
  "جلوگیری از خروج نقدینگی",
  "تماس توسط کاربر",
  "آموزش و راهنمایی",
] as const;

export const CALL_DURATIONS = [
  "0 تا 5 دقیقه",
  "5 تا 10 دقیقه",
  "10 تا 30 دقیقه",
  "30 دقیقه تا 1 ساعت",
  "بالای 1 ساعت",
] as const;

export const ACCOUNT_CHECK_PAGES = [
  "0 تا 10 صفحه",
  "بین 10 تا 30 صفحه",
  "بین 30 تا 50 صفحه",
  "بالای 50 صفحه",
  "کاربر خیلی قدیمی",
] as const;

export const PORTFOLIO_TRADE_TYPES = ["OCO", "اسپات", "مارکت"] as const;

export function formatPayloadSummary(
  category: ActivityCategory,
  payload: Record<string, string>,
  numericValue: number
): string {
  switch (category) {
    case "goftino":
      return `کاربر: ${payload.customer_name || "-"} | موضوع: ${payload.topic || "-"} | وضعیت: ${payload.status || "کامل شده"}`;
    case "call_success":
      return `شناسه: ${payload.user_id || "-"} | موضوع: ${payload.topic || "-"} | مدت: ${payload.duration || "-"}`;
    case "call_failed":
      return `شناسه: ${payload.user_id || "-"} | تماس ناموفق`;
    case "capital":
      return `شناسه: ${payload.user_id || "-"} | مبلغ: ${formatCapitalMillions(Number(numericValue || 0))} (عدد ثبتی: ${numericValue})`;
    case "kyc":
      return `شناسه کاربر: ${payload.user_id || "-"}`;
    case "ticket":
      return `عنوان: ${payload.ticket_title || "-"} | شناسه کاربر: ${payload.user_id || "-"}`;
    case "account_check":
      return `شناسه کاربر: ${payload.user_id || "-"} | صفحات گردش: ${payload.pages_range || "-"}`;
    case "hash_check":
    case "withdraw_hash":
    case "account_charge":
      return `شناسه: ${payload.user_id || "-"} | ارز: ${payload.coin_name || "-"} | مقدار: ${payload.amount || "-"} | تاریخ ثبتی: ${payload.exact_date || "-"}`;
    case "portfolio":
      return `ارز: ${payload.coin_name || "-"} | نوع معامله: ${payload.trade_type || "-"}`;
    case "asashield":
      return `سایت: ${payload.site_name || "-"} | توضیح: ${payload.description || "-"}`;
    case "misc":
      return `تسک: ${payload.task_name || "-"} | توضیح: ${payload.description || "-"}`;
    default:
      return JSON.stringify(payload);
  }
}
