import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, SlidersHorizontal, Ticket, ChevronDown, AlertTriangle } from "lucide-react";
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
import { TicketCard } from "@/components/TicketCard";
import { cn } from "@/lib/utils";
import {
  apiFetch,
  formatEventDate,
  koboToNaira,
  naira,
  type ApiEvent,
  type ListEventsResponse,
} from "@/lib/api";

type EventsSearch = { category?: string };

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

export const Route = createFileRoute("/events/")({
  validateSearch: (s: Record<string, unknown>): EventsSearch => ({
    category: typeof s.category === "string" && s.category ? s.category : undefined,
  }),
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

// Mirrors the backend EventCategory enum — filtering by any other value can
// never match an event.
const CATEGORIES: { label: string; value: string }[] = [
  { label: "Weddings & Walimah", value: "wedding" },
  { label: "Concerts & Shows", value: "concert" },
  { label: "Conferences & Summits", value: "conference" },
  { label: "Workshops", value: "workshop" },
  { label: "Religious Programs", value: "religious" },
  { label: "Sports & Fitness", value: "sports" },
  { label: "Exhibitions", value: "exhibition" },
  { label: "Other", value: "other" },
];

const CITIES = ["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Kano", "Enugu"];

const DATE_OPTIONS = [
  { value: "any", label: "Any Date" },
  { value: "today", label: "Today" },
  { value: "weekend", label: "This Weekend" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
];

type SortKey = "date" | "price-asc" | "price-desc" | "name";
const PAGE_SIZE = 9;

function dateRange(kind: string): { start?: string; end?: string } {
  if (kind === "any") return {};
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);
  if (kind === "today") {
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
  } else if (kind === "weekend") {
    const day = now.getDay(); // 0 Sun ... 6 Sat
    const daysToSat = (6 - day + 7) % 7;
    start.setDate(now.getDate() + daysToSat);
    start.setHours(0, 0, 0, 0);
    end.setDate(start.getDate() + 1);
    end.setHours(23, 59, 59, 999);
  } else if (kind === "week") {
    const day = now.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    start.setDate(now.getDate() + diffToMon);
    start.setHours(0, 0, 0, 0);
    end.setTime(start.getTime());
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
  } else if (kind === "month") {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    end.setMonth(now.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
  }
  return { start: start.toISOString(), end: end.toISOString() };
}

function BrowseEvents() {
  const { category: categoryParam } = Route.useSearch();
  const [eventType, setEventType] = useState<EventType>("all");
  const [categories, setCategories] = useState<string[]>(
    categoryParam ? [categoryParam] : [],
  ); // values
  const [cities, setCities] = useState<string[]>([]);
  const [dateFilter, setDateFilter] = useState("any");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("date");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState<ApiEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  // Apply a ?category= deep link (e.g. from the home page chips) if it
  // changes while this page is already mounted.
  useEffect(() => {
    if (!categoryParam) return;
    setCategories((prev) =>
      prev.length === 1 && prev[0] === categoryParam ? prev : [categoryParam],
    );
  }, [categoryParam]);

  // Reset page when filters change
  const filterSig = `${eventType}|${categories.join(",")}|${cities.join(",")}|${dateFilter}|${debouncedSearch}`;
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    setPage(1);
  }, [filterSig]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(PAGE_SIZE));
    if (eventType !== "all") params.set("eventType", eventType);
    if (categories.length === 1) params.set("category", categories[0]);
    if (cities.length === 1) params.set("city", cities[0]);
    if (debouncedSearch) params.set("search", debouncedSearch);
    const { start, end } = dateRange(dateFilter);
    if (start) params.set("startDate", start);
    if (end) params.set("endDate", end);

    apiFetch<ListEventsResponse>(`/api/events?${params.toString()}`, {
      signal: controller.signal,
    })
      .then((data) => {
        let list = data.events ?? [];
        // Client-side narrowing when multiple categories/cities selected (API takes only one)
        if (categories.length > 1) {
          list = list.filter((e) => e.category && categories.includes(e.category));
        }
        if (cities.length > 1) {
          list = list.filter((e) => e.venue?.city && cities.includes(e.venue.city));
        }
        setEvents(list);
        setTotal(data.total ?? list.length);
        setTotalPages(data.totalPages ?? 1);
      })
      .catch((err) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setError("Couldn't load events");
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [page, eventType, categories, cities, dateFilter, debouncedSearch, reloadKey]);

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

  const sorted = useMemo(() => {
    const list = [...events];
    const lowest = (e: ApiEvent) =>
      e.tiers && e.tiers.length
        ? Math.min(...e.tiers.map((t) => t.price))
        : e.lowestPrice ?? 0;
    if (sort === "price-asc") list.sort((a, b) => lowest(a) - lowest(b));
    else if (sort === "price-desc") list.sort((a, b) => lowest(b) - lowest(a));
    else if (sort === "name") list.sort((a, b) => a.title.localeCompare(b.title));
    else
      list.sort(
        (a, b) =>
          new Date(a.startDate ?? 0).getTime() -
          new Date(b.startDate ?? 0).getTime(),
      );
    return list;
  }, [events, sort]);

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

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);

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
        <aside className="hidden md:block">
          <div className="sticky top-24">{filtersUI}</div>
        </aside>

        <div className="min-w-0">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events, artists, venues…"
              className="h-12 rounded-xl border-[--hairline-strong] bg-surface pl-10 text-base focus-visible:border-ink focus-visible:ring-ink/10"
            />
          </div>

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

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              {loading
                ? "Loading events…"
                : total === 0
                  ? "No events"
                  : `Showing ${rangeStart}–${rangeEnd} of ${total} ${total === 1 ? "event" : "events"}`}
            </p>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-ink">
                Sort by:
              </span>
              <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
                <SelectTrigger className="h-9 w-[200px] border-[--hairline-strong] bg-surface">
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

          {loading ? (
            <SkeletonGrid />
          ) : error ? (
            <ErrorState onRetry={() => setReloadKey((k) => k + 1)} />
          ) : sorted.length === 0 ? (
            <EmptyState onClear={clearAll} />
          ) : (
            <>
              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {sorted.map((e) => {
                  const lowest = e.tiers && e.tiers.length
                    ? Math.min(...e.tiers.map((t) => t.price))
                    : e.lowestPrice ?? 0;
                  return (
                    <TicketCard
                      key={e._id}
                      eventId={e.slug ?? e._id}
                      title={e.title}
                      image={e.coverImage ?? undefined}
                      date={formatEventDate(e.startDate)}
                      city={e.venue?.city ?? ""}
                      type={e.eventType}
                      price={
                        e.eventType === "paid" && lowest
                          ? naira(koboToNaira(lowest))
                          : undefined
                      }
                    />
                  );
                })}
              </div>

              <Pagination
                page={page}
                totalPages={totalPages}
                onChange={setPage}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 9 }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col overflow-hidden rounded-2xl border border-[--hairline-strong] bg-surface"
        >
          <div className="aspect-[16/10] w-full animate-pulse bg-ink/10" />
          <div className="space-y-3 p-5">
            <div className="h-5 w-3/4 animate-pulse rounded bg-ink/10" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-ink/10" />
            <div className="mt-4 h-8 w-1/3 animate-pulse rounded bg-ink/10" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mt-16 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[--hairline-strong] bg-surface px-6 py-20 text-center">
      <AlertTriangle className="h-16 w-16 text-muted-ink" strokeWidth={1.25} />
      <h3 className="mt-6 font-display text-2xl text-ink">Couldn't load events</h3>
      <p className="mt-2 max-w-sm text-sm text-muted-ink">
        Please check your connection and try again.
      </p>
      <Button onClick={onRetry} className="mt-6">
        Try Again
      </Button>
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
            activeClass="bg-brand-purple text-white border-brand-purple"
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
              key={c.value}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-ink"
            >
              <Checkbox
                checked={categories.includes(c.value)}
                onCheckedChange={() => toggleCategory(c.value)}
              />
              <span>{c.label}</span>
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
        className="self-start text-sm font-medium text-brand-purple hover:underline"      >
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
    <Collapsible defaultOpen className="border-b border-[--hairline-strong] pb-5">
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
          : "border-[--hairline-strong] bg-surface text-ink hover:bg-ink/5",
      )}
    >
      {label}
    </button>
  );
}

function EmptyState({ onClear }: { onClear: () => void }) {
  return (
    <div className="mt-16 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[--hairline-strong] bg-surface px-6 py-20 text-center">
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

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);
  return (
    <nav className="mt-10 flex items-center justify-center gap-2">
      <button
        onClick={() => onChange(Math.max(1, page - 1))}
        disabled={page === 1}
        className="rounded-lg border border-[--hairline-strong] bg-surface px-4 py-2 text-sm text-ink transition-colors hover:bg-ink/5 disabled:opacity-40"
      >
        Previous
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          className={cn(
            "h-10 w-10 rounded-lg border text-sm font-medium transition-colors",
            page === p
              ? "border-ink bg-ink text-paper"
              : "border-[--hairline-strong] bg-surface text-ink hover:bg-ink/5",
          )}
        >
          {p}
        </button>
      ))}
      <button
        onClick={() => onChange(Math.min(totalPages, page + 1))}
        disabled={page === totalPages}
        className="rounded-lg border border-[--hairline-strong] bg-surface px-4 py-2 text-sm text-ink transition-colors hover:bg-ink/5 disabled:opacity-40"
      >
        Next
      </button>
    </nav>
  );
}
