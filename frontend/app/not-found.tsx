import Link from "next/link";

export const metadata = { title: "Page not found · DAB Automotive" };
export default function NotFound() {
  return (
    <main className="not-found">
      <span className="eyebrow text-accent">DAB Automotive</span>
      <h1 className="h1">Page not found</h1>
      <p lang="ur" dir="rtl">یہ صفحہ موجود نہیں۔</p>
      <Link className="action button-text" data-variant="primary" href="/">
        Home · ہوم
      </Link>
    </main>
  );
}
