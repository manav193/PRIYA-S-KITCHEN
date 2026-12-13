import type { Metadata } from "next";
import { getAdminSnapshot } from "@/lib/data";
import { AdminProvider } from "@/context/AdminContext";
import AdminShell from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: {
    default: "Admin Console",
    template: "%s — Admin • Priya's Kitchen",
  },
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const snapshot = await getAdminSnapshot();

  return (
    <AdminProvider initial={snapshot}>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
