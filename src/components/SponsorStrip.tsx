import type { EventSponsor } from "@/lib/api";

// Groups sponsors by label so several logos can share one heading,
// e.g. "Powered by [Raenest] [Paystack]" followed by "Sponsored by [Acme]".
export function SponsorStrip({ sponsors }: { sponsors?: EventSponsor[] }) {
  if (!sponsors || sponsors.length === 0) return null;

  const groups: { label: string; items: EventSponsor[] }[] = [];
  for (const sponsor of sponsors) {
    const group = groups.find((g) => g.label === sponsor.label);
    if (group) group.items.push(sponsor);
    else groups.push({ label: sponsor.label, items: [sponsor] });
  }

  return (
    <section
      aria-label="Event sponsors"
      className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-l-4 border-border-warm border-l-brand-purple bg-surface px-4 py-3"
    >
      {groups.map((group, index) => (
        <div
          key={group.label}
          className={
            "flex flex-wrap items-center gap-x-4 gap-y-2" +
            (index > 0 ? " sm:border-l sm:border-border-warm sm:pl-6" : "")
          }
        >
          <span className="text-sm text-muted-ink">{group.label}</span>
          {group.items.map((sponsor, i) => {
            const logo = (
              <img
                src={sponsor.logoUrl}
                alt={sponsor.name}
                title={sponsor.name}
                loading="lazy"
                className="h-8 max-w-[130px] object-contain"
              />
            );
            return sponsor.link ? (
              <a
                key={i}
                href={sponsor.link}
                target="_blank"
                rel="noopener noreferrer sponsored"
                aria-label={sponsor.name}
              >
                {logo}
              </a>
            ) : (
              <span key={i}>{logo}</span>
            );
          })}
        </div>
      ))}
    </section>
  );
}
