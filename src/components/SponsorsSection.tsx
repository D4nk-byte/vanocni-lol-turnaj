import { ExternalLink, Gift } from "lucide-react";
import type { PublicTextsMap, Sponsor } from "@/lib/types";
import { DEFAULT_PUBLIC_TEXTS } from "@/lib/constants";
import { EditableText } from "./EditableText";

interface SponsorsSectionProps {
  sponsors: Sponsor[];
  texts?: PublicTextsMap;
  editable?: boolean;
  onChangeText?: (key: keyof PublicTextsMap, value: string) => void;
}

export function SponsorsSection({
  sponsors,
  texts = DEFAULT_PUBLIC_TEXTS,
  editable = false,
  onChangeText,
}: SponsorsSectionProps) {
  if (!sponsors || (sponsors.length === 0 && !editable)) return null;

  return (
    <section className="mt-14">
      <div className="mb-5 flex items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-widest text-sky-300/80 uppercase">
            <Gift className="h-3.5 w-3.5 text-[#C89B3C]" />
            <EditableText
              value={texts.sponsors_eyebrow}
              editable={editable}
              onChange={(v) => onChangeText?.("sponsors_eyebrow", v)}
            />
          </div>
          <h2 className="font-display mt-1 text-xl font-bold tracking-wide text-[#F0E6D2] sm:text-2xl">
            <EditableText
              value={texts.sponsors_heading}
              editable={editable}
              onChange={(v) => onChangeText?.("sponsors_heading", v)}
            />
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sponsors.map((sponsor) => {
          const content = (
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <SponsorBadge sponsor={sponsor} />
                <div className="min-w-0">
                  {sponsor.tier && (
                    <div className="text-[10px] font-bold tracking-widest text-[#C89B3C] uppercase">
                      {sponsor.tier}
                    </div>
                  )}
                  <div className="font-display truncate text-base font-bold text-[#F0E6D2] transition group-hover:text-white">
                    {sponsor.name}
                  </div>
                </div>
              </div>

              {sponsor.website_url && (
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/10 text-sky-300 transition group-hover:border-sky-300/70 group-hover:bg-sky-500/20 group-hover:text-white">
                  <ExternalLink className="h-4 w-4" />
                </span>
              )}
            </div>
          );

          if (sponsor.website_url) {
            return (
              <a
                key={sponsor.id}
                href={sponsor.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="hextech-card hextech-card-hover group block rounded-2xl p-4"
                title={`Přejít na web ${sponsor.name}`}
              >
                {content}
              </a>
            );
          }

          return (
            <div
              key={sponsor.id}
              className="hextech-card group rounded-2xl p-4"
            >
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function SponsorBadge({ sponsor }: { sponsor: Pick<Sponsor, "name" | "icon_url" | "emoji"> }) {
  if (sponsor.icon_url) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#C89B3C]/40 bg-slate-900/90 p-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={sponsor.icon_url}
          alt={sponsor.name}
          className="h-full w-full rounded-lg object-contain"
        />
      </div>
    );
  }

  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#C89B3C]/40 bg-gradient-to-br from-[#C89B3C]/20 to-slate-900/90 text-2xl shadow-inner">
      {sponsor.emoji || "🎁"}
    </div>
  );
}
