import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TicketCard } from "@/components/TicketCard";

export const Route = createFileRoute("/design-system")({
  head: () => ({ meta: [{ title: "Design System · Safwah" }] }),
  component: DesignSystem,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5">
      <div>
        <p className="font-mono text-xs uppercase tracking-widest text-muted-ink">Section</p>
        <h2 className="font-display text-2xl text-ink">{title}</h2>
      </div>
      <div className="rounded-2xl border border-border-warm bg-surface p-6">{children}</div>
    </section>
  );
}

function DesignSystem() {
  const swatches: { name: string; cls: string; hex: string }[] = [
    { name: "Ink", cls: "bg-ink", hex: "#1B1F3D" },
    { name: "Ember", cls: "bg-ember", hex: "#FF6B4A" },
    { name: "Sage", cls: "bg-sage", hex: "#2D9C8A" },
    { name: "Paper", cls: "bg-paper border border-border-warm", hex: "#FAFAF8" },
    { name: "Surface", cls: "bg-surface border border-border-warm", hex: "#FFFFFF" },
    { name: "Charcoal", cls: "bg-charcoal", hex: "#1F1F1F" },
    { name: "Muted", cls: "bg-muted-ink", hex: "#6B6B6B" },
    { name: "Border", cls: "bg-border-warm", hex: "#E5E3DD" },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-14 sm:px-6 lg:px-8">
      <header className="space-y-3">
        <p className="font-mono text-xs uppercase tracking-widest text-ember">Foundation · v0.1</p>
        <h1 className="font-display text-5xl text-ink">Safwah Design System</h1>
        <p className="max-w-2xl text-muted-ink">
          The visual foundation for Safwah Ticketing — colors, type, components and our signature
          ticket-stub card.
        </p>
      </header>

      <Section title="Colors">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {swatches.map((s) => (
            <div key={s.name} className="space-y-2">
              <div className={`h-20 w-full rounded-xl ${s.cls}`} />
              <div>
                <p className="font-display text-sm text-ink">{s.name}</p>
                <p className="font-mono text-xs text-muted-ink">{s.hex}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <div className="space-y-6">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
              Display · Clash Display
            </p>
            <p className="font-display text-5xl text-ink">Sounds of the City</p>
            <p className="font-display text-3xl text-ink">Walimah of Aisha & Yusuf</p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
              Body · Satoshi
            </p>
            <p className="text-base text-charcoal">
              Discover concerts, conferences, weddings and walimah happening near you. Pay once, get
              your ticket — or RSVP for free to invitation-only events.
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-muted-ink">
              Mono · JetBrains Mono
            </p>
            <p className="font-mono text-sm text-ink">SAT · 15 MAR 2026 · 7:00 PM</p>
            <p className="font-mono text-sm text-ink">TKT-9F2A-7K3B</p>
          </div>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button>Buy Ticket</Button>
          <Button variant="secondary">Continue</Button>
          <Button variant="sage">RSVP Free</Button>
          <Button variant="outline">Learn More</Button>
          <Button variant="ghost">Cancel</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large CTA</Button>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-3">
          <Badge variant="paid">Paid Ticket</Badge>
          <Badge variant="invitation">Invitation Only</Badge>
          <Badge variant="default">Featured</Badge>
          <Badge variant="outline">Lagos</Badge>
          <Badge variant="muted">Sold Out</Badge>
        </div>
      </Section>

      <Section title="Form Inputs">
        <div className="grid max-w-md gap-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="you@example.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" placeholder="Aisha Bello" />
          </div>
        </div>
      </Section>

      <Section title="Ticket Card · Signature Component">
        <div className="grid gap-6 sm:grid-cols-2">
          <TicketCard
            title="Sounds of the City — Live in Lagos"
            date="SAT · 15 MAR 2026 · 7:00 PM"
            city="Eko Hotel, Lagos"
            type="paid"
            price="₦15,000"
          />
          <TicketCard
            title="Walimah of Aisha & Yusuf"
            date="SUN · 04 MAY 2026 · 2:00 PM"
            city="Abuja"
            type="invitation"
          />
        </div>
      </Section>
    </div>
  );
}
