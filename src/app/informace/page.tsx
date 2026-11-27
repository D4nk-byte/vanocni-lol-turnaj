import { getPageBySlug, getSettings } from "@/lib/db";
import { CustomPageView } from "@/components/CustomPageView";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Informace | Vánoční LoL Turnaj",
};

export default function InformacePage() {
  const page = getPageBySlug("informace");
  const settings = getSettings();
  return <CustomPageView page={page} settings={settings} />;
}
