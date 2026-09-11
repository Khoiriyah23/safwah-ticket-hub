import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { DateTimeField } from "@/components/DateTimeField";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch, type ApiEvent, type ApiTier } from "@/lib/api";
// import { Country } from "country-state-city";
import { ImageUpload } from "@/components/ImageUpload";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import { LocationPicker } from "@/components/LocationPicker";

export const Route = createFileRoute("/organizer/events/$id/edit")({
  head: () => ({ meta: [{ title: "Edit Event · Safwah" }] }),
  component: EditEventPage,
});

const CATEGORIES = [
  "conference",
  "workshop",
  "wedding",
  "religious",
  "sports",
  "exhibition",
  "other",
];

const DEFAULT_LAT = 6.5244; // Lagos — used until a real location is set
const DEFAULT_LNG = 3.3792;

function EditEventPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("conference");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isOnline, setIsOnline] = useState(false);
  const [onlineLink, setOnlineLink] = useState("");
  const [venueName, setVenueName] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | undefined>(undefined);
  const [lng, setLng] = useState<number | undefined>(undefined);
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country, setCountry] = useState("Nigeria");
  const [csc, setCsc] = useState<typeof import("country-state-city") | null>(null);

  useEffect(() => {
    import("country-state-city").then(setCsc);
  }, []);

  const countryIso = csc?.Country.getAllCountries().find((c) => c.name === country)?.isoCode;

  const stateIso =
    csc && countryIso
      ? csc.State.getStatesOfCountry(countryIso).find((s) => s.name === state)?.isoCode
      : undefined;

  const cityCenter = (() => {
    if (!csc || !countryIso || !stateIso || !city.trim()) return undefined;
    const match = csc.City.getCitiesOfState(countryIso, stateIso).find(
      (c) => c.name.toLowerCase() === city.trim().toLowerCase(),
    );
    return match?.latitude && match?.longitude
      ? { lat: parseFloat(match.latitude), lng: parseFloat(match.longitude) }
      : undefined;
  })();
  const [coverImage, setCoverImage] = useState("");
  const [tiers, setTiers] = useState<ApiTier[]>([]);
  const [tierDates, setTierDates] = useState<Record<string, { start: string; end: string }>>({});
  const [tierSaving, setTierSaving] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
        apiFetch<{ event: ApiEvent; tiers?: ApiTier[] }>(`/api/events/${id}`)
      .then((res) => {
        if (cancelled) return;
        const ev = res.event;
        const fetchedTiers = res.tiers ?? [];
        setTiers(fetchedTiers);
        setTierDates(
          Object.fromEntries(
            fetchedTiers.map((t) => [
              t._id,
              {
                start: toLocalInputValue(t.salesStartDate),
                end: toLocalInputValue(t.salesEndDate),
              },
            ]),
          ),
        );
        if ((ev.stats?.totalTicketsSold ?? 0) > 0) {
          setBlocked(true);
          return;
        }
        setTitle(ev.title);
        setDescription(ev.description ?? "");
        setCategory(ev.category ?? "conference");
        setStartDate(toLocalInputValue(ev.startDate));
        setEndDate(toLocalInputValue(ev.endDate));
        setIsOnline(!!ev.isOnline);
        setOnlineLink(ev.onlineLink ?? "");
        setVenueName(ev.venue?.name ?? "");
        setAddress(ev.venue?.address ?? "");
        setLat(ev.venue?.lat);
        setLng(ev.venue?.lng);
        setCity(ev.venue?.city ?? "");
        setState(ev.venue?.state ?? "");
        setCountry(ev.venue?.country ?? "Nigeria");
        setCoverImage(ev.coverImage ?? "");
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  function toLocalInputValue(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

  const formValid =
    title.trim().length > 0 &&
    description.trim().length >= 20 &&
    !!startDate &&
    !!endDate &&
    new Date(endDate) > new Date(startDate) &&
    (isOnline
      ? onlineLink.trim().length > 0
      : venueName.trim() && address.trim() && city.trim() && state.trim() && country.trim());

  async function handleSubmit() {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        title,
        description,
        category,
        coverImage,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        isOnline,
      };
      if (isOnline) {
        body.onlineLink = onlineLink;
      } else {
        body.venue = { name: venueName, address, city, state, country, lat, lng };
      }

      await apiFetch(`/api/events/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });

      toast.success("Event updated successfully");
      navigate({ to: "/organizer" });
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ?? "Something went wrong. Please try again.";
      setSubmitError(msg);
        } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveTierWindow(tierId: string) {
    const dates = tierDates[tierId];
    if (!dates) return;
    setTierSaving((prev) => ({ ...prev, [tierId]: true }));
    try {
      await apiFetch(`/api/events/${id}/tiers/${tierId}`, {
        method: "PATCH",
        body: JSON.stringify({
          salesStartDate: dates.start ? new Date(dates.start).toISOString() : null,
          salesEndDate: dates.end ? new Date(dates.end).toISOString() : null,
        }),
      });
      toast.success("Sales window updated");
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to update sales window.");
    } finally {
      setTierSaving((prev) => ({ ...prev, [tierId]: false }));
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link
        to="/organizer"
        className="inline-flex items-center gap-1 text-sm text-muted-ink hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> My Events
      </Link>

      <h1 className="font-display text-3xl text-ink sm:text-4xl">Edit Event</h1>

      {loading && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Loading event…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center text-sm text-muted-ink">
          Couldn't load this event.
        </div>
      )}

      {!loading && !error && blocked && (
        <div className="rounded-2xl border border-border-warm bg-surface p-10 text-center">
          <p className="font-display text-xl text-ink">This event can no longer be edited</p>
          <p className="mt-2 text-sm text-muted-ink">
            Events with tickets already sold can't be changed, to protect data on
            buyers' existing tickets.
          </p>
          <Button asChild className="mt-6">
            <Link to="/organizer">My Events</Link>
          </Button>
        </div>
      )}

      {!loading && !error && tiers.length > 0 && (
        <div className="flex flex-col gap-4 rounded-2xl border border-border-warm bg-surface p-6">
          <div>
            <h2 className="font-display text-lg text-ink">Ticket Sales Windows</h2>
            <p className="text-xs text-muted-ink">
              Extend or adjust when each tier is on sale — this works even after tickets have sold.
            </p>
          </div>
          {tiers.map((tier) => (
            <div key={tier._id} className="rounded-xl border border-border-warm p-4">
              <p className="text-sm font-medium text-ink">{tier.name}</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Field label="Sales Start">
                  <DateTimeField
                    value={tierDates[tier._id]?.start ?? ""}
                    onChange={(v) =>
                      setTierDates((prev) => ({ ...prev, [tier._id]: { ...prev[tier._id], start: v } }))
                    }
                  />
                </Field>
                <Field label="Sales End">
                  <DateTimeField
                    value={tierDates[tier._id]?.end ?? ""}
                    onChange={(v) =>
                      setTierDates((prev) => ({ ...prev, [tier._id]: { ...prev[tier._id], end: v } }))
                    }
                  />
                </Field>
              </div>
              <div className="mt-3 flex justify-end">
                <Button
                  size="sm"
                  onClick={() => handleSaveTierWindow(tier._id)}
                  disabled={tierSaving[tier._id]}
                  className="gap-2"
                >
                  {tierSaving[tier._id] && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && !error && !blocked && (
        <div className="flex flex-col gap-5 rounded-2xl border border-border-warm bg-surface p-6">
          <Field label="Cover Image">
            <ImageUpload value={coverImage} onChange={setCoverImage} folder="event-covers" />
          </Field>

          <Field label="Title">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>

          <Field label="Description" hint={`${description.trim().length}/20 minimum`}>
            <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>

          <Field label="Category">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c} className="capitalize">
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start Date & Time">
              <DateTimeField value={startDate} onChange={setStartDate} />
            </Field>
            <Field label="End Date & Time">
              <DateTimeField value={endDate} onChange={setEndDate} />
            </Field>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border-warm p-3">
            <div>
              <p className="text-sm font-medium text-ink">Online event</p>
              <p className="text-xs text-muted-ink">Hide venue and share a link instead</p>
            </div>
            <Switch checked={isOnline} onCheckedChange={setIsOnline} />
          </div>

          {isOnline ? (
            <Field label="Online Link">
              <Input value={onlineLink} onChange={(e) => setOnlineLink(e.target.value)} />
            </Field>
          ) : (
            <>
              <Field label="Venue Name">
                <Input value={venueName} onChange={(e) => setVenueName(e.target.value)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="City">
                  <Input value={city} onChange={(e) => setCity(e.target.value)} />
                </Field>
                <Field label="State">
                  <Input value={state} onChange={(e) => setState(e.target.value)} />
                </Field>
              </div>
              <Field label="Country">
                <Input value={country} onChange={(e) => setCountry(e.target.value)} />
              </Field>
              <Field label="Address">
                <AddressAutocomplete
                  value={address}
                  onChange={setAddress}
                  onSelect={({ address: selected, lat: selectedLat, lng: selectedLng }) => {
                    setAddress(selected);
                    setLat(selectedLat);
                    setLng(selectedLng);
                  }}
                  countryIso={countryIso}
                  proximityLat={cityCenter?.lat}
                  proximityLng={cityCenter?.lng}
                />
              </Field>
              <Field label="Pinpoint on Map" hint="Drag or tap the pin to set the exact spot">
                <LocationPicker
                  lat={lat ?? cityCenter?.lat ?? DEFAULT_LAT}
                  lng={lng ?? cityCenter?.lng ?? DEFAULT_LNG}
                  onChange={({ lat: newLat, lng: newLng }) => {
                    setLat(newLat);
                    setLng(newLng);
                  }}
                />
              </Field>
            </>
          )}

          {submitError && <p className="text-sm text-ember">{submitError}</p>}

          <div className="flex justify-end gap-3">
            <Button variant="ghost" asChild>
              <Link to="/organizer">Cancel</Link>
            </Button>
            <Button onClick={handleSubmit} disabled={submitting || !formValid} className="gap-2">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Saving…
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        {hint && <span className="text-[10px] text-muted-ink">{hint}</span>}
      </div>
      <div className="mt-1">{children}</div>
    </div>
  );
}