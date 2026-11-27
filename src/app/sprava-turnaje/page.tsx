import { isAdminAuthenticated } from "@/lib/auth";
import { ensureCloudHydrated, getAdminTournamentData } from "@/lib/db";
import { AdminPortal } from "@/components/admin/AdminPortal";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Správa turnaje | Administrace",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  await ensureCloudHydrated();
  const authenticated = await isAdminAuthenticated();
  const initialData = authenticated ? getAdminTournamentData() : null;

  return (
    <AdminPortal
      initialAuthenticated={authenticated}
      initialData={initialData}
    />
  );
}
