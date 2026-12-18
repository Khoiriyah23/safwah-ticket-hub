import { RegistrationWindowField } from "@/components/RegistrationWindowField";
import { RichTextEditor } from "@/components/RichTextEditor";
import { stripHtml } from "@/lib/richText";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ScheduleField } from "@/components/ScheduleField";
import { SalesWindowField } from "@/components/SalesWindowField";
import { EventExtrasCard } from "@/components/EventExtrasCard";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch, type ApiEvent, type ApiTier, type ApplicationQuestion } from "@/lib/api";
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
  "dining",
  "other",
];

const DEFAULT_LAT = 6.5244; // Lagos — used until a real location is set
const DEFAULT_LNG = 3.3792;

type ApplicationQuestionDraft = {
  id: string;
  label: string;
  type: "text" | "textarea" | "select" | "multiselect" | "number";
  required: boolean;
  options: string; // comma-separated, only used for select/multiselect
};

const GROUP_SIZES = [3, 5, 7, 10] as const;

type TierDraft = {
  name: string;
  description: string;
  price: string; // naira
  qty: string;
  start: string;
  end: string;
  groupDiscounts: Record<3 | 5 | 7 | 10, { enabled: boolean; discount: string }>;
};

function emptyGroupDiscounts(): TierDraft["groupDiscounts"] {
  return {
    3: { enabled: false, discount: "" },
    5: { enabled: false, discount: "" },
    7: { enabled: false, discount: "" },
    10: { enabled: false, discount: "" },
  };
}

function emptyTierDraft(): TierDraft {
  return {
    name: "",
    description: "",
    price: "",
    qty: "",
    start: "",
    end: "",
    groupDiscounts: emptyGroupDiscounts(),
  };
}

function tierToDraft(t: ApiTier, toLocal: (iso?: string) => string): TierDraft {
  const gd = emptyGroupDiscounts();
  for (const g of t.groupDiscounts ?? []) {
    if ((GROUP_SIZES as readonly number[]).includes(g.groupSize)) {
      gd[g.groupSize as 3 | 5 | 7 | 10] = {
        enabled: true,
        discount: String(g.discountPerPerson / 100),
      };
    }
  }
  return {
    name: t.name,
    description: t.description ?? "",
    price: String(t.price / 100),
    qty: String(t.totalQuantity ?? ""),
    start: toLocal(t.salesStartDate),
    end: toLocal(t.salesEndDate),
    groupDiscounts: gd,
  };
}

function tierProblem(d: TierDraft): string | null {
  if (!d.name.trim()) return "Tier name is required.";
  if (!(Number(d.price) >= 1)) return "Price must be at least ₦1.";
  if (!Number.isInteger(Number(d.qty)) || Number(d.qty) < 1) {
    return "Quantity must be a whole number, at least 1.";
  }
  for (const size of GROUP_SIZES) {
    const gd = d.groupDiscounts[size];
    if (gd.enabled && (!(Number(gd.discount) >= 0) || Number(gd.discount) > Number(d.price))) {
      return `Discount for groups of ${size} can't exceed the ticket price.`;
    }
  }
  if (d.start && d.end && new Date(d.end) <= new Date(d.start)) {
    return "Sales end must be after the start.";
  }
  return null;
}

// Price and group discounts are omitted for tiers that have sold, since
// the backend locks them.
function tierPayload(d: TierDraft, hasSales: boolean) {
  const base = {
    name: d.name.trim(),
    description: d.description.trim(),
    totalQuantity: Number(d.qty),
  };
  if (hasSales) return base;
  return {
    ...base,
    price: Math.round(Number(d.price) * 100),
    groupDiscounts: GROUP_SIZES.filter((s) => d.groupDiscounts[s].enabled).map((s) => ({
      groupSize: s,
      discountPerPerson: Math.round(Number(d.groupDiscounts[s].discount || 0) * 100),
    })),
  };
}

function TierFields({
  draft,
  sold,
  onChange,
}: {
  draft: TierDraft;
  sold: number;
  onChange: (patch: Partial<TierDraft>) => void;
}) {
  const locked = sold > 0;
  return (
    <div className="mt-3 flex flex-col gap-4">
      <Field label="Tier Name">
        <Input value={draft.name} onChange={(e) => onChange({ name: e.target.value })} />
      </Field>
      <Field label="Description">
        <Input
          value={draft.description}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price (₦)" hint={locked ? "Locked: tickets have sold" : undefined}>
          <Input
            type="number"
            min={1}
            value={draft.price}
            disabled={locked}
            onChange={(e) => onChange({ price: e.target.value })}
          />
        </Field>
        <Field label="Quantity" hint={locked ? `${sold} sold, increase only` : undefined}>
          <Input
            type="number"
            min={1}
            value={draft.qty}
            onChange={(e) => onChange({ qty: e.target.value })}
          />
        </Field>
      </div>
      <div className="flex flex-col gap-2">
        <Label>Group Discounts (₦ off per person){locked ? " · locked" : ""}</Label>
        {GROUP_SIZES.map((size) => {
          const gd = draft.groupDiscounts[size];
          return (
            <div
              key={size}
              className="flex items-center gap-3 rounded-lg border border-border-warm p-3"
            >
              <Switch
                checked={gd.enabled}
                disabled={locked}
                onCheckedChange={(v) =>
                  onChange({
                    groupDiscounts: { ...draft.groupDiscounts, [size]: { ...gd, enabled: v } },
                  })
                }
              />
              <span className="text-sm text-ink">Groups of {size}</span>
              {gd.enabled && (
                <Input
                  type="number"
                  min={0}
                  placeholder="₦ off"
                  className="ml-auto w-28"
                  value={gd.discount}
                  disabled={locked}
                  onChange={(e) =>
                    onChange({
                      groupDiscounts: {
                        ...draft.groupDiscounts,
                        [size]: { ...gd, discount: e.target.value },
                      },
                    })
                  }
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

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
  const [eventType, setEventType] = useState<"paid" | "invitation">("paid");
  const [registrationStart, setRegistrationStart] = useState("");
  const [attendeeLimit, setAttendeeLimit] = useState("");
  const [bulkTicketing, setBulkTicketing] = useState(false);
  const [registrationEnd, setRegistrationEnd] = useState("");
  const [isOnline, setIsOnline] = useState(false);
  const [onlineLink, setOnlineLink] = useState("");
  const [venueName, setVenueName] = useState("");
  const [address, setAddress] = useState("");
  const [directions, setDirections] = useState("");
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
  const [tierDates, setTierDates] = useState<Record<string, TierDraft>>({});
  const [newTier, setNewTier] = useState<TierDraft>(emptyTierDraft());
  const [showNewTier, setShowNewTier] = useState(false);
  const [tierSaving, setTierSaving] = useState<Record<string, boolean>>({});

  // Application gating — existing question IDs are preserved on load so
  // edits to a label/type don't orphan answers already submitted against
  // that question; only genuinely NEW questions get a fresh id.
  const [applicationRequired, setApplicationRequired] = useState(false);
  const [multiDayCheckIn, setMultiDayCheckIn] = useState(false);
  const [merchEnabled, setMerchEnabled] = useState(false);
  const [merchFulfillmentMode, setMerchFulfillmentMode] = useState<"pickup" | "ship" | "both">(
    "pickup",
  );
  const [merchSaving, setMerchSaving] = useState(false);
  const [checkInsPerDay, setCheckInsPerDay] = useState("1");
  const [checkInSaving, setCheckInSaving] = useState(false);
  const [questions, setQuestions] = useState<ApplicationQuestionDraft[]>([]);

  function addQuestion() {
    setQuestions((prev) => [
      ...prev,
      { id: crypto.randomUUID(), label: "", type: "text", required: true, options: "" },
    ]);
  }

  function updateQuestion(id: string, patch: Partial<ApplicationQuestionDraft>) {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }

  function removeQuestion(id: string) {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  }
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
          Object.fromEntries(fetchedTiers.map((t) => [t._id, tierToDraft(t, toLocalInputValue)])),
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
        setEventType(ev.eventType);
        setRegistrationStart(toLocalInputValue(ev.registrationStartDate ?? undefined));
        setAttendeeLimit(
          typeof ev.invitation?.attendeeLimit === "number"
            ? String(ev.invitation.attendeeLimit)
            : "",
        );
        setBulkTicketing(!!ev.bulkTicketing);
        setRegistrationEnd(toLocalInputValue(ev.registrationEndDate ?? undefined));
        setIsOnline(!!ev.isOnline);
        setOnlineLink(ev.onlineLink ?? "");
        setVenueName(ev.venue?.name ?? "");
        setAddress(ev.venue?.address ?? "");
        setDirections(ev.venue?.directions ?? "");
        setLat(ev.venue?.lat);
        setLng(ev.venue?.lng);
        setCity(ev.venue?.city ?? "");
        setState(ev.venue?.state ?? "");
        setCountry(ev.venue?.country ?? "Nigeria");
        setCoverImage(ev.coverImage ?? "");
        setApplicationRequired(!!ev.applicationRequired);
        setMultiDayCheckIn(ev.checkInMode === "multi-day");
        setCheckInsPerDay(String(ev.checkInsPerDay ?? 1));
        setMerchEnabled(!!ev.merchEnabled);
        setMerchFulfillmentMode(ev.merchFulfillmentMode ?? "pickup");
        setQuestions(
          (ev.applicationForm?.questions ?? []).map((q) => ({
            id: q.id,
            label: q.label,
            type: q.type,
            required: q.required,
            options: (q.options ?? []).join(", "),
          })),
        );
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

  async function handleAddTier() {
    const problem = tierProblem(newTier);
    if (problem) {
      toast.error(problem);
      return;
    }
    setTierSaving((prev) => ({ ...prev, new: true }));
    try {
      const res = await apiFetch<{ tier: ApiTier }>(`/api/events/${id}/tiers`, {
        method: "POST",
        body: JSON.stringify({
          ...tierPayload(newTier, false),
          salesStartDate: newTier.start ? new Date(newTier.start).toISOString() : undefined,
          salesEndDate: newTier.end ? new Date(newTier.end).toISOString() : undefined,
        }),
      });
      setTiers((prev) => [...prev, res.tier]);
      setTierDates((prev) => ({
        ...prev,
        [res.tier._id]: tierToDraft(res.tier, toLocalInputValue),
      }));
      setNewTier(emptyTierDraft());
      setShowNewTier(false);
      toast.success("Tier added");
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to add tier.");
    } finally {
      setTierSaving((prev) => ({ ...prev, new: false }));
    }
  }

  function toLocalInputValue(iso?: string) {
    if (!iso) return "";
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  const formValid =
    title.trim().length > 0 &&
    stripHtml(description).trim().length >= 20 &&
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
      if (eventType === "invitation") {
        body.registrationStartDate = registrationStart
          ? new Date(registrationStart).toISOString()
          : null;
        body.registrationEndDate = registrationEnd ? new Date(registrationEnd).toISOString() : null;
        // null clears the cap and falls back to granted capacity.
        const limit = Number(attendeeLimit);
        body.attendeeLimit =
          attendeeLimit.trim() && Number.isInteger(limit) && limit > 0 ? limit : null;
        body.bulkTicketing = bulkTicketing;
      }
      if (applicationRequired) {
        body.applicationRequired = true;
        body.applicationForm = {
          questions: questions
            .filter((q) => q.label.trim())
            .map((q) => ({
              id: q.id,
              label: q.label.trim(),
              type: q.type,
              required: q.required,
              options:
                q.type === "select" || q.type === "multiselect"
                  ? q.options
                      .split(",")
                      .map((o) => o.trim())
                      .filter(Boolean)
                  : undefined,
            })),
        };
      } else {
        body.applicationRequired = false;
      }
      if (isOnline) {
        body.onlineLink = onlineLink;
      } else {
        body.venue = {
          name: venueName,
          address,
          directions: directions.trim(),
          city,
          state,
          country,
          lat,
          lng,
        };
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

  // Independent of the tickets-sold block — an organizer can turn multi-day
  // check-in on, or change how many scans are allowed per day, at any time,
  // even while the event is already live and attendees have claimed tickets.
  async function handleSaveCheckInSettings() {
    const perDay = Math.max(1, Math.floor(Number(checkInsPerDay) || 1));
    setCheckInSaving(true);
    try {
      await apiFetch(`/api/events/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          checkInMode: multiDayCheckIn ? "multi-day" : "single",
          checkInsPerDay: multiDayCheckIn ? perDay : 1,
        }),
      });
      toast.success("Check-in settings updated");
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to update check-in settings.");
    } finally {
      setCheckInSaving(false);
    }
  }

  async function handleSaveMerchSettings() {
    setMerchSaving(true);
    try {
      await apiFetch(`/api/events/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ merchEnabled, merchFulfillmentMode }),
      });
      toast.success("Shop settings updated");
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Failed to update shop settings.");
    } finally {
      setMerchSaving(false);
    }
  }

  async function handleSaveTierWindow(tierId: string) {
    const dates = tierDates[tierId];
    if (!dates) return;
    const tier = tiers.find((t) => t._id === tierId);
    const problem = tierProblem(dates);
    if (problem) {
      toast.error(problem);
      return;
    }
    setTierSaving((prev) => ({ ...prev, [tierId]: true }));
    try {
      const res = await apiFetch<{ tier: ApiTier }>(`/api/events/${id}/tiers/${tierId}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...tierPayload(dates, (tier?.soldCount ?? 0) > 0),
          salesStartDate: dates.start ? new Date(dates.start).toISOString() : null,
          salesEndDate: dates.end ? new Date(dates.end).toISOString() : null,
        }),
      });
      setTiers((prev) => prev.map((t) => (t._id === tierId ? res.tier : t)));
      toast.success("Tier updated");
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
            Events with tickets already sold can't be changed, to protect data on buyers' existing
            tickets.
          </p>
          <Button asChild className="mt-6">
            <Link to="/organizer">My Events</Link>
          </Button>
        </div>
      )}

      {!loading && !error && tiers.length > 0 && (
        <div className="flex flex-col gap-4 rounded-2xl border border-border-warm bg-surface p-6">
          <div>
            <h2 className="font-display text-lg text-ink">Ticket Tiers</h2>
            <p className="text-xs text-muted-ink">
              Edit tiers below. Price and group discounts lock once a tier sells, but you can always
              adjust when each tier is on sale — this works even after tickets have sold.
            </p>
          </div>
          {tiers.map((tier) => (
            <div key={tier._id} className="rounded-xl border border-border-warm p-4">
              <p className="text-sm font-medium text-ink">
                {tier.name}
                <span className="ml-2 text-xs font-normal text-muted-ink">
                  {tier.soldCount ?? 0} sold
                </span>
              </p>
              <TierFields
                draft={tierDates[tier._id] ?? tierToDraft(tier, toLocalInputValue)}
                sold={tier.soldCount ?? 0}
                onChange={(patch) =>
                  setTierDates((prev) => ({
                    ...prev,
                    [tier._id]: {
                      ...(prev[tier._id] ?? tierToDraft(tier, toLocalInputValue)),
                      ...patch,
                    },
                  }))
                }
              />
              <div className="mt-3">
                <Field label="Sales dates (optional)">
                  <SalesWindowField
                    salesStart={tierDates[tier._id]?.start ?? ""}
                    salesEnd={tierDates[tier._id]?.end ?? ""}
                    eventStart={startDate}
                    onStartChange={(v) =>
                      setTierDates((prev) => ({
                        ...prev,
                        [tier._id]: { ...prev[tier._id], start: v },
                      }))
                    }
                    onEndChange={(v) =>
                      setTierDates((prev) => ({
                        ...prev,
                        [tier._id]: { ...prev[tier._id], end: v },
                      }))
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

      {!loading && !error && (
        <div className="flex flex-col gap-4 rounded-2xl border border-border-warm bg-surface p-6">
          <div>
            <h2 className="font-display text-lg text-ink">Check-In Settings</h2>
            <p className="text-xs text-muted-ink">
              Works even after tickets have sold and claimed — safe to change while the event is
              already live.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border-warm p-3">
            <div>
              <p className="text-sm font-medium text-ink">Multi-day check-in</p>
              <p className="text-xs text-muted-ink">
                For programs running across several days — each attendee can check in once per day,
                instead of once in total
              </p>
            </div>
            <Switch checked={multiDayCheckIn} onCheckedChange={setMultiDayCheckIn} />
          </div>

          {multiDayCheckIn && (
            <Field
              label="Check-ins allowed per day"
              hint="e.g. 2 for a morning and afternoon session"
            >
              <Input
                type="number"
                min={1}
                step={1}
                value={checkInsPerDay}
                onChange={(e) => setCheckInsPerDay(e.target.value)}
                className="max-w-[120px]"
              />
            </Field>
          )}

          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={handleSaveCheckInSettings}
              disabled={checkInSaving}
              className="gap-2"
            >
              {checkInSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Check-In Settings
            </Button>
          </div>
        </div>
      )}

      {!loading && !error && (
        <div className="flex flex-col gap-4 rounded-2xl border border-border-warm bg-surface p-6">
          <div>
            <h2 className="font-display text-lg text-ink">Shop Settings</h2>
            <p className="text-xs text-muted-ink">
              Sell products to attendees for this event. Manage what's for sale under the Shop tab.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border-warm p-3">
            <div>
              <p className="text-sm font-medium text-ink">Enable shop sales</p>
              <p className="text-xs text-muted-ink">
                Lets attendees buy from your shop alongside or after getting their ticket
              </p>
            </div>
            <Switch checked={merchEnabled} onCheckedChange={setMerchEnabled} />
          </div>

          {merchEnabled && (
            <Field label="Fulfillment">
              <select
                className="h-9 w-full max-w-[220px] rounded-md border border-border-warm bg-background px-3 text-sm"
                value={merchFulfillmentMode}
                onChange={(e) =>
                  setMerchFulfillmentMode(e.target.value as "pickup" | "ship" | "both")
                }
              >
                <option value="pickup">Pickup at the event</option>
                <option value="ship">Ship to buyer</option>
                <option value="both">Both — buyer chooses</option>
              </select>
            </Field>
          )}

          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={handleSaveMerchSettings}
              disabled={merchSaving}
              className="gap-2"
            >
              {merchSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Shop Settings
            </Button>
          </div>
        </div>
      )}

      {!loading && !error && tiers.length > 0 && (
        <div className="flex flex-col gap-4 rounded-2xl border border-border-warm bg-surface p-6">
          {showNewTier ? (
            <>
              <h2 className="font-display text-lg text-ink">New Tier</h2>
              <TierFields
                draft={newTier}
                sold={0}
                onChange={(patch) => setNewTier((prev) => ({ ...prev, ...patch }))}
              />
              <Field label="Sales dates (optional)">
                <SalesWindowField
                  salesStart={newTier.start}
                  salesEnd={newTier.end}
                  eventStart={startDate}
                  onStartChange={(v) => setNewTier((prev) => ({ ...prev, start: v }))}
                  onEndChange={(v) => setNewTier((prev) => ({ ...prev, end: v }))}
                />
              </Field>
              <div className="flex justify-end gap-3">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowNewTier(false);
                    setNewTier(emptyTierDraft());
                  }}
                >
                  Cancel
                </Button>
                <Button onClick={handleAddTier} disabled={tierSaving["new"]} className="gap-2">
                  {tierSaving["new"] && <Loader2 className="h-4 w-4 animate-spin" />}
                  Add Tier
                </Button>
              </div>
            </>
          ) : (
            <Button variant="outline" onClick={() => setShowNewTier(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Add Another Tier
            </Button>
          )}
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

          <Field label="Description" hint={`${stripHtml(description).trim().length}/20 minimum`}>
            <RichTextEditor
              value={description}
              onChange={setDescription}
              placeholder="Tell attendees what to expect…"
            />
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

          <Field label="When">
            <ScheduleField
              startDate={startDate}
              endDate={endDate}
              onStartChange={setStartDate}
              onEndChange={setEndDate}
            />
          </Field>

          {eventType === "invitation" && !isOnline && (
            <div className="flex items-center justify-between rounded-lg border border-border-warm p-3">
              <div>
                <p className="text-sm font-medium text-ink">Issue tickets in bulk</p>
                <p className="text-xs text-muted-ink">
                  Upload a CSV and download a QR ticket for each person. Bulk events are never free
                  — publishing one needs a guest package, and your free events don't apply. It can
                  only be switched on while the event is still a draft.
                </p>
              </div>
              <Switch checked={bulkTicketing} onCheckedChange={setBulkTicketing} />
            </div>
          )}

          {eventType === "invitation" && (
            <Field
              label="How many attendees?"
              hint="Claiming stops once this many people have a spot. Leave blank for no limit."
            >
              <Input
                type="number"
                min={1}
                placeholder="e.g. 40"
                value={attendeeLimit}
                onChange={(e) => setAttendeeLimit(e.target.value)}
              />
            </Field>
          )}

          {eventType === "invitation" && (
            <Field label="Registration dates">
              <RegistrationWindowField
                opensAt={registrationStart}
                closesAt={registrationEnd}
                eventStart={startDate}
                eventEnd={endDate}
                applicationGated={applicationRequired}
                onOpensChange={setRegistrationStart}
                onClosesChange={setRegistrationEnd}
              />
            </Field>
          )}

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
              <Field
                label="Full address or directions (optional)"
                hint="Landmarks, block or gate. Helps guests find you when the map pin is not exact."
              >
                <Input
                  value={directions}
                  maxLength={300}
                  placeholder="e.g. Block C, behind the main library, 2nd gate"
                  onChange={(e) => setDirections(e.target.value)}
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

          <div className="flex items-center justify-between rounded-lg border border-border-warm p-3">
            <div>
              <p className="text-sm font-medium text-ink">Require an application</p>
              <p className="text-xs text-muted-ink">
                Attendees apply first — you approve or reject before they can claim/buy a ticket
              </p>
            </div>
            <Switch checked={applicationRequired} onCheckedChange={setApplicationRequired} />
          </div>

          {applicationRequired && (
            <div className="flex flex-col gap-3 rounded-xl border border-border-warm p-4">
              <Label>Application Questions</Label>
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="relative flex flex-col gap-2 rounded-lg border border-border-warm p-3"
                >
                  <button
                    type="button"
                    aria-label="Remove question"
                    onClick={() => removeQuestion(q.id)}
                    className="absolute right-2 top-2 text-muted-ink hover:text-brand-purple"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <Input
                    placeholder="Question (e.g. Why do you want to join?)"
                    value={q.label}
                    onChange={(e) => updateQuestion(q.id, { label: e.target.value })}
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Select
                      value={q.type}
                      onValueChange={(v) =>
                        updateQuestion(q.id, { type: v as ApplicationQuestionDraft["type"] })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="text">Short answer</SelectItem>
                        <SelectItem value="textarea">Long answer</SelectItem>
                        <SelectItem value="number">Number</SelectItem>
                        <SelectItem value="select">Single choice</SelectItem>
                        <SelectItem value="multiselect">Multiple choice</SelectItem>
                      </SelectContent>
                    </Select>
                    <label className="flex items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={q.required}
                        onChange={(e) => updateQuestion(q.id, { required: e.target.checked })}
                      />
                      Required
                    </label>
                  </div>
                  {(q.type === "select" || q.type === "multiselect") && (
                    <Input
                      placeholder="Options, comma-separated (e.g. Beginner, Intermediate, Advanced)"
                      value={q.options}
                      onChange={(e) => updateQuestion(q.id, { options: e.target.value })}
                    />
                  )}
                </div>
              ))}
              <Button type="button" variant="outline" onClick={addQuestion} className="gap-2">
                <Plus className="h-4 w-4" /> Add Question
              </Button>
            </div>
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
          <EventExtrasCard eventId={id} />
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
