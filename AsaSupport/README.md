# AsaSupport — سامانه مدیریت و ارزیابی عملکرد پشتیبانی آساکوین

پروژه کامل **Next.js 15 + Supabase + Vercel** با هزینه ۱۰۰٪ رایگان برای مدیریت عملکرد، امتیازدهی خودکار، رتبه‌بندی زنده و گزارش‌گیری تیم پشتیبانی صرافی آساکوین.

## راه‌اندازی در ۵ دقیقه (کاملاً رایگان)

### ۱. ساخت دیتابیس رایگان در Supabase
1. در [supabase.com](https://supabase.com) یک پروژه رایگان بسازید.
2. وارد بخش **SQL Editor** شوید و کل محتوای فایل `supabase/schema.sql` را اجرا کنید.
3. از مسیر **Project Settings → API** سه مقدار زیر را کپی کنید:
   - `Project URL` (`NEXT_PUBLIC_SUPABASE_URL`)
   - `anon public` (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `service_role secret` (`SUPABASE_SERVICE_ROLE_KEY`)

### ۲. دیپلوی رایگان روی Vercel
1. این پوشه را در یک ریپازیتوری GitHub آپلود کنید.
2. در [vercel.com](https://vercel.com) روی **Add New Project** کلیک کرده و ریپازیتوری را انتخاب کنید.
3. در بخش **Environment Variables** چهار متغیر زیر را اضافه کنید:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `AUTH_SECRET` (یک رشته تصادفی طولانی، مثلاً `asasupport-secret-2026-xyz`)
4. روی **Deploy** کلیک کنید.

### ۳. ورود اولیه
- پنل ادمین: `/admin` — رمز پیش‌فرض: `admin` (بلافاصله از تب تنظیمات قابل تغییر است).
- پنل پشتیبان‌ها: `/` — با نام کاربری و رمزی که ادمین ساخته است وارد شوند.
