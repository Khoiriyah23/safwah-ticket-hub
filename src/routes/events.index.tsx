import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, Ticket, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { TicketCard, type TicketCardProps } from "@/components/TicketCard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/events/")({
  head: () => ({
    meta: [
      { title: "Browse Events · Safwah Ticketing" },
      {
        name: "description",
        content:
          "Browse concerts, conferences, weddings, walimah and more across Nigeria.",
      },
    ],
  }),
  component: BrowseEvents,
});

type EventType = "all" | "paid" | "invitation";

interface SampleEvent extends TicketCardProps {
  id: string;
  category: string;
  numericPrice: number;
}

const CATEGORIES = [
  "Weddings & Walimah",
  "Concerts & Shows",
  "Conferences & Summits",
  "Naming Ceremonies",
  "Graduations",
  "Comedy & Nightlife",
  "Reunions",
  "Religious Programs",
];

const CITIES = ["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Kano", "Enugu"];

const DATE_OPTIONS = [
  { value: "any", label: "Any Date" },
  { value: "today", label: "Today" },
  { value: "weekend", label: "This Weekend" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
];

const SAMPLE_EVENTS: SampleEvent[] = [
  {
    id: "1",
    title: "Davido Live in Lagos",
    date: "SAT · 15 MAR 2026 · 8:00 PM",
    city: "Lagos",
    type: "paid",
    price: "₦25,000",
    numericPrice: 25000,
    category: "Concerts & Shows",
  },
  {
    id: "2",
    title: "Amaka & Tunde's Walimah",
    date: "SUN · 22 MAR 2026 · 2:00 PM",
    city: "Abuja",
    type: "invitation",
    numericPrice: 0,
    category: "Weddings & Walimah",
  },
  {
    id: "3",
    title: "Lagos Tech Summit 2026",
    date: "THU · 09 APR 2026 · 9:00 AM",
    city: "Lagos",
    type: "paid",
    price: "₦15,000",
    numericPrice: 15000,
    category: "Conferences & Summits",
  },
  {
    id: "4",
    title: "Basketmouth Uncensored",
    date: "FRI · 17 APR 2026 · 9:00 PM",
    city: "Port Harcourt",
    type: "paid",
    price: "₦10,000",
    numericPrice: 10000,
    category: "Comedy & Nightlife",
  },
  {
    id: "5",
    title: "Zainab's Naming Ceremony",
    date: "SAT · 04 APR 2026 · 11:00 AM",
    city: "Kano",
    type: "invitation",
    numericPrice: 0,
    category: "Naming Ceremonies",
  },
  {
    id: "6",
    title: "UI Class of 2020 Reunion",
    date: "SAT · 25 APR 2026 · 6:00 PM",
    city: "Ibadan",
    type: "invitation",
    numericPrice: 0,
    category: "Reunions",
  },
  {
    id: "7",
    title: "Burna Boy: Lagos Homecoming",
    date: "SAT · 02 MAY 2026 · 8:00 PM",
    city: "Lagos",
    type: "paid",
    price: "₦35,000",
    numericPrice: 35000,
    category: "Concerts & Shows",
  },
  {
    id: "8",
    title: "Chiamaka & Emeka's Wedding",
    date: "SAT · 09 MAY 2026 · 1:00 PM",
    city: "Enugu",
    type: "invitation",
    numericPrice: 0,
    category: "Weddings & Walimah",
  },
  {
    id: "9",
    title: "Abuja Founders Conference",
    date: "WED · 13 MAY 2026 · 10:00 AM",
    city: "Abuja",
    type: "paid",
    price: "₦20,000",
    numericPrice: 20000,
    category: "Conferences & Summits",
  },
];

type SortKey = "date" | "price-asc" | "price-desc" | "name";

function BrowseEvents() {
  const [eventType, setEventType] = useState<EventType>("all");
  const [categories, setCategories] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [dateFilter, setDateFilter] = useState("any");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("date");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const toggle = (
    value: string,
    arr: string[],
    setArr: (v: string[]) => void,
  ) => {
    setArr(arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value]);
  };

  const clearAll = () => {
    setEventType("all");
    setCategories([]);
    setCities([]);
    setDateFilter("any");
    setSearch("");
  };

  const filtered = useMemo(() => {
    let list = SAMPLE_EVENTS.filter((e) => {
      if (eventType !== "all" && e.type !== eventType) return false;
      if (categories.length && !categories.includes(e.category)) return false;
      if (cities.length && !cities.includes(e.city)) return false;
      if (
        search &&
        !`${e.title} ${e.city} ${e.category}`
          .toLowerCase()
          .includes(search.toLowerCase())
      )
        return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sort === "price-asc") return a.numericPrice - b.numericPrice;
      if (sort === "price-desc") return b.numericPrice - a.numericPrice;
      if (sort === "name") return a.title.localeCompare(b.title);
      return 0;
    });

    return list;
  }, [eventType, categories, cities, search, sort]);

  const filtersUI = (
    <FiltersPanel
      eventType={eventType}
      setEventType={setEventType}
      categories={categories}
      toggleCategory={(c) => toggle(c, categories, setCategories)}
      cities={cities}
      toggleCity={(c) => toggle(c, cities, setCities)}
      dateFilter={dateFilter}
      setDateFilter={setDateFilter}
      onClear={clearAll}
    />
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-10 md:py-14">
      <header className="mb-8">
        <h1 className="font-display text-4xl text-ink md:text-5xl">
          Browse Events
        </h1>
        <p className="mt-2 text-muted-ink">
          Find concerts, conferences, weddings, and walimah across Nigeria.
        </p>
      </header>

      <div className="grid gap-8 md:grid-cols-[280px_1fr]">
        {/* Desktop sidebar */}
        <aside className="hidden md:block">
          <div className="sticky top-24">{filtersUI}</div>
        </aside>

        {/* Results column */}
        <div className="min-w-0">
          {/* Search bar */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events, artists, venues…"
              className="h-12 rounded-xl border-border-warm bg-surface pl-10 text-base focus-visible:border-ink focus-visible:ring-ink/10"
            />
          </div>

          {/* Mobile filter button */}
          <div className="mt-4 md:hidden">
            <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" className="w-full">
                  <SlidersHorizontal className="h-4 w-4" />
                  Filters
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto">
                <SheetTitle className="font-display text-lg text-ink">
                  Filter Events
                </SheetTitle>
                <div className="mt-4">{filtersUI}</div>
              </SheetContent>
            </Sheet>
          </div>

          {/* Count + sort */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              Showing {filtered.length}{" "}
              {filtered.length === 1 ? "event" : "events"}
            </p>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-ink">
                Sort by:
              </span>
              <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
                <SelectTrigger className="h-9 w-[200px] border-border-warm bg-surface">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="date">Date (Soonest)</SelectItem>
                  <SelectItem value="price-asc">Price (Low to High)</SelectItem>
                  <SelectItem value="price-desc">Price (High to Low)</SelectItem>
                  <SelectItem value="name">Name (A–Z)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Grid or empty */}
          {filtered.length === 0 ? (
            <EmptyState onClear={clearAll} />
          ) : (
            <>
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((e) => (
                  <TicketCard
                    key={e.id}
                    {...e}
                    eventId={e.type === "paid" ? "paid-sample" : "invite-sample"}
                  />

                ))}
              </div>

              <Pagination />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function FiltersPanel(props: {
  eventType: EventType;
  setEventType: (v: EventType) => void;
  categories: string[];
  toggleCategory: (c: string) => void;
  cities: string[];
  toggleCity: (c: string) => void;
  dateFilter: string;
  setDateFilter: (v: string) => void;
  onClear: () => void;
}) {
  const {
    eventType,
    setEventType,
    categories,
    toggleCategory,
    cities,
    toggleCity,
    dateFilter,
    setDateFilter,
    onClear,
  } = props;

  return (
    <div className="flex flex-col gap-6">
      <h2 className="hidden font-semibold text-ink md:block">Filter Events</h2>

      <FilterSection title="Event Type">
        <div className="grid grid-cols-3 gap-2">
          <TypeChip
            label="All"
            active={eventType === "all"}
            activeClass="bg-ink text-paper border-ink"
            onClick={() => setEventType("all")}
          />
          <TypeChip
            label="Paid"
            active={eventType === "paid"}
            activeClass="bg-ember text-white border-ember"
            onClick={() => setEventType("paid")}
          />
          <TypeChip
            label="Invite"
            active={eventType === "invitation"}
            activeClass="bg-sage text-white border-sage"
            onClick={() => setEventType("invitation")}
          />
        </div>
      </FilterSection>

      <FilterSection title="Category">
        <div className="flex flex-col gap-2.5">
          {CATEGORIES.map((c) => (
            <label
              key={c}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-ink"
            >
              <Checkbox
                checked={categories.includes(c)}
                onCheckedChange={() => toggleCategory(c)}
              />
              <span>{c}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      <FilterSection title="City">
        <div className="flex flex-col gap-2.5">
          {CITIES.map((c) => (
            <label
              key={c}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-ink"
            >
              <Checkbox
                checked={cities.includes(c)}
                onCheckedChange={() => toggleCity(c)}
              />
              <span>{c}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      <FilterSection title="Date">
        <RadioGroup value={dateFilter} onValueChange={setDateFilter}>
          {DATE_OPTIONS.map((o) => (
            <div key={o.value} className="flex items-center gap-2.5">
              <RadioGroupItem value={o.value} id={`date-${o.value}`} />
              <Label
                htmlFor={`date-${o.value}`}
                className="cursor-pointer text-sm text-ink"
              >
                {o.label}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </FilterSection>

      <button
        onClick={onClear}
        className="self-start text-sm font-medium text-ember hover:underline"
      >
        Clear All Filters
      </button>
    </div>
  );
}

function FilterSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Collapsible defaultOpen className="border-b border-border-warm pb-5">
      <CollapsibleTrigger className="group flex w-full items-center justify-between text-left">
        <span className="font-display text-sm font-semibold uppercase tracking-wider text-ink">
          {title}
        </span>
        <ChevronDown className="h-4 w-4 text-muted-ink transition-transform group-data-[state=closed]:-rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-4">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function TypeChip({
  label,
  active,
  activeClass,
  onClick,
}: {
  label: string;
  active: boolean;
  activeClass: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-lg border px-2 py-2 text-xs font-medium transition-colors",
        active
          ? activeClass
          : "border-border-warm bg-surface text-ink hover:bg-ink/5",
      )}
    >
      {label}
    </button>
  );
}

function EmptyState({ onClear }: { onClear: () => void }) {
  return (
    <div className="mt-16 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-warm bg-surface px-6 py-20 text-center">
      <Ticket className="h-16 w-16 text-muted-ink" strokeWidth={1.25} />
      <h3 className="mt-6 font-display text-2xl text-ink">No events found</h3>
      <p className="mt-2 max-w-sm text-sm text-muted-ink">
        Try adjusting your filters or search term.
      </p>
      <Button onClick={onClear} className="mt-6">
        Clear Filters
      </Button>
    </div>
  );
}

function Pagination() {
  const [page, setPage] = useState(1);
  const pages = [1, 2, 3];
  return (
    <nav className="mt-10 flex items-center justify-center gap-2">
      <button
        onClick={() => setPage((p) => Math.max(1, p - 1))}
        className="rounded-lg border border-border-warm bg-surface px-4 py-2 text-sm text-ink transition-colors hover:bg-ink/5"
      >
        Previous
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => setPage(p)}
          className={cn(
            "h-10 w-10 rounded-lg border text-sm font-medium transition-colors",
            page === p
              ? "border-ink bg-ink text-paper"
              : "border-border-warm bg-surface text-ink hover:bg-ink/5",
          )}
        >
          {p}
        </button>
      ))}
      <button
        onClick={() => setPage((p) => Math.min(pages.length, p + 1))}
        className="rounded-lg border border-border-warm bg-surface px-4 py-2 text-sm text-ink transition-colors hover:bg-ink/5"
      >
        Next
      </button>
    </nav>
  );
}
