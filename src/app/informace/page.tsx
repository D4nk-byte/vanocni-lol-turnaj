import { ensureCloudHydrated, getPageBySlug, getSettings } from "@/lib/db";
import { CustomPageView } from "@/components/CustomPageView";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Informace | Vánoční LoL Turnaj",
};

export default async function InformacePage() {
  await ensureCloudHydrated();
  const page = getPageBySlug("informace");
  const settings = getSettings();
  return <CustomPageView page={page} settings={settings} />;
}
