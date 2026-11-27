import { ensureCloudHydrated, getPageBySlug, getSettings } from "@/lib/db";
import { CustomPageView } from "@/components/CustomPageView";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pravidla | Vánoční LoL Turnaj",
};

export default async function PravidlaPage() {
  await ensureCloudHydrated();
  const page = getPageBySlug("pravidla");
  const settings = getSettings();
  return <CustomPageView page={page} settings={settings} />;
}
