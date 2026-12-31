import Link from "next/link";
import { Page } from "@/components/ui/Chrome";
export default function NotFound() {
  return (
    <Page>
      <h1 className="text-3xl font-extrabold">هذه الصفحة غير موجودة</h1>
      <p className="mt-3 text-lg text-muted">ربما تغيّر الرابط. المكتبة كاملة هنا:</p>
      <Link href="/activities" className="btn-main mt-6">افتح مكتبة الأنشطة</Link>
    </Page>
  );
}
