import { RegistrationWindowField } from "@/components/RegistrationWindowField";
import { RichTextEditor } from "@/components/RichTextEditor";
import { stripHtml } from "@/lib/richText";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { Ticket, Mail, Plus, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ScheduleField } from "@/components/ScheduleField";
import { SalesWindowField } from "@/components/SalesWindowField";
import {
  CheckoutExtrasEditor,
  checkoutExtrasError,
  type CheckoutFieldDraft,
} from "@/components/CheckoutExtrasEditor";
import { ImageUpload } from "@/components/ImageUpload";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import { LocationPicker } from "@/components/LocationPicker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { EventLinkField } from "@/components/EventLinkField";
import { SponsorsEditor, cleanSponsorDrafts, type SponsorDraft } from "@/components/SponsorsEditor";
export const Route = createFileRoute("/organizer/create")({
  head: () => ({ meta: [{ title: "Create Event · Safwah" }] }),
  component: CreateEventPage,
});

type EventType = "paid" | "invitation";
type GroupDiscount = { enabled: boolean; discount: string };
type Tier = {
  name: string;
  description: string;
  price: string;
  qty: string;
  salesStartDate: string;
  salesEndDate: string;
  groupDiscounts: Record<3 | 5 | 7 | 10, GroupDiscount>;
};
const GROUP_SIZES = [3, 5, 7, 10] as const;

type ApplicationQuestionDraft = {
  id: string;
  label: string;
  type: "text" | "textarea" | "select" | "multiselect" | "number";
  required: boolean;
  options: string; // comma-separated, only used for select/multiselect
};
function emptyGroupDiscounts(): Tier["groupDiscounts"] {
  return {
    3: { enabled: false, discount: "" },
    5: { enabled: false, discount: "" },
    7: { enabled: false, discount: "" },
    10: { enabled: false, discount: "" },
  };
}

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

const DEFAULT_LAT = 6.5244; // Lagos — used untilthe organizer sets a real location
const DEFAULT_LNG = 3.3792;

const DRAFT_KEY = "safwah_create_event_draft";

// Every field that should survive a page reload / accidental navigation.
// csc (the country-state-city module) and computed values are deliberately
// excluded — only raw user input is persisted.
type EventDraft = {
  savedAt: number;
  eventType: EventType;
  registrationStart?: string;
  registrationEnd?: string;
  title: string;
  description: string;
  category: string;
  startDate: string;
  endDate: string;
  coverImage: string;
  isOnline: boolean;
  onlineLink: string;
  venueName: string;
  address: string;
  directions?: string;
  lat?: number;
  lng?: number;
  city: string;
  state: string;
  country: string;
  countryIso: string;
  stateIso: string;
  tiers: Tier[];
  multiDayCheckIn: boolean;
  applicationRequired: boolean;
  bulkTicketing: boolean;
  isUnlisted: boolean;
  questions: ApplicationQuestionDraft[];
  checkoutFields?: CheckoutFieldDraft[];
  postPurchaseUrl?: string;
  step: 1 | 2 | 3;
};
function CreateEventPage() {
  const navigate = useNavigate();
  const [profileChecked, setProfileChecked] = useState(false);
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const restoreCheckedRef = useRef(false);

  useEffect(() => {
    apiFetch<{ profile: { _id: string } }>("/api/organizers/me")
      .then(() => setProfileChecked(true))
      .catch(() => {
        toast.error("Complete your organizer profile before creating an event.");
        navigate({ to: "/organizer/settings" });
      });
  }, [navigate]);

  const [step, setStep] = useState<1 | 2 | 3>(1);

  useEffect(() => {
    document.getElementById("organizer-content-scroll")?.scrollTo({ top: 0, behavior: "instant" });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [cheapestPackage, setCheapestPackage] = useState<{
    guests: number;
    totalCostKobo: number;
  } | null>(null);

  useEffect(() => {
    apiFetch<{ packages: { guests: number; totalCostKobo: number }[] }>("/api/invitations/packages")
      .then((res) => {
        if (res.packages.length > 0) setCheapestPackage(res.packages[0]);
      })
      .catch(() => {
        // Non-critical — falls back to generic copy below
      });
  }, []);
  // Step 1
  const [eventType, setEventType] = useState<EventType>("paid");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("conference");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [registrationStart, setRegistrationStart] = useState("");
  const [registrationEnd, setRegistrationEnd] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [sponsors, setSponsors] = useState<SponsorDraft[]>([]);
  const [freeTier, setFreeTier] = useState<{
    enabled: boolean;
    eventsAllowed: number;
    eventsRemaining: number;
    guestsPerEvent: number;
  } | null>(null);
  useEffect(() => {
    apiFetch<{
      freeTier: {
        enabled: boolean;
        eventsAllowed: number;
        eventsRemaining: number;
        guestsPerEvent: number;
      };
    }>("/api/organizers/free-tier")
      .then((res) => setFreeTier(res.freeTier))
      .catch(() => setFreeTier(null));
  }, []);

  // Step 2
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
  const [countryIso, setCountryIso] = useState("");
  const [stateIso, setStateIso] = useState("");
  const [csc, setCsc] = useState<typeof import("country-state-city") | null>(null);

  useEffect(() => {
    import("country-state-city").then((mod) => {
      setCsc(mod);
      const nigeria = mod.Country.getAllCountries().find((c) => c.isoCode === "NG");
      if (nigeria) setCountryIso(nigeria.isoCode);
    });
  }, []);

  const countries = csc ? csc.Country.getAllCountries() : [];
  const states = csc && countryIso ? csc.State.getStatesOfCountry(countryIso) : [];
  const cities =
    csc && countryIso && stateIso ? csc.City.getCitiesOfState(countryIso, stateIso) : [];

  const selectedCityObj = cities.find((c) => c.name === city);
  const cityCenter =
    selectedCityObj?.latitude && selectedCityObj?.longitude
      ? { lat: parseFloat(selectedCityObj.latitude), lng: parseFloat(selectedCityObj.longitude) }
      : undefined;

  function handleCountryChange(iso: string) {
    const selected = countries.find((c) => c.isoCode === iso);
    setCountryIso(iso);
    setCountry(selected?.name ?? "");
    setStateIso("");
    setState("");
    setCity("");
  }

  function handleStateChange(iso: string) {
    const selected = states.find((s) => s.isoCode === iso);
    setStateIso(iso);
    setState(selected?.name ?? "");
    setCity("");
  }

  // Step 3
  const [tiers, setTiers] = useState<Tier[]>([
    {
      name: "",
      description: "",
      price: "",
      qty: "",
      salesStartDate: "",
      salesEndDate: "",
      groupDiscounts: emptyGroupDiscounts(),
    },
  ]);

  // Multi-day check-in (optional) — the same ticket can be scanned once
  // per day across the event's date range, instead of once ever.
  const [multiDayCheckIn, setMultiDayCheckIn] = useState(false);
  const [checkInsPerDay, setCheckInsPerDay] = useState("1");

  // Application gating (optional) — attendees apply and must be approved
  // by the organizer before they can claim/buy a ticket.
  const [applicationRequired, setApplicationRequired] = useState(false);
  const [bulkTicketing, setBulkTicketing] = useState(false);
  const [isUnlisted, setIsUnlisted] = useState(false);
  const [attendeeLimit, setAttendeeLimit] = useState("");

  // Bulk issuance produces scannable QR tickets, which an online event has no
  // use for. Clearing it here keeps the two settings from contradicting each
  // other if the organizer enables bulk and then switches the event online.
  useEffect(() => {
    if (isOnline && bulkTicketing) setBulkTicketing(false);
  }, [isOnline, bulkTicketing]);

  // Bulk issuance produces scannable QR tickets, which an online event has no
  // use for. Clearing it here keeps the two settings from contradicting each
  // other if the organizer enables bulk and then switches the event online.
  useEffect(() => {
    if (isOnline && bulkTicketing) setBulkTicketing(false);
  }, [isOnline, bulkTicketing]);
  const [questions, setQuestions] = useState<ApplicationQuestionDraft[]>([]);
  const [checkoutFields, setCheckoutFields] = useState<CheckoutFieldDraft[]>([]);
  const [postPurchaseUrl, setPostPurchaseUrl] = useState("");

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

  // On mount: if a draft was left behind (page reload, browser closed,
  // navigated away to complete profile setup, etc.), offer to restore it
  // before the organizer starts typing into a blank form again.
  useEffect(() => {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) {
      restoreCheckedRef.current = true;
      return;
    }
    let draft: EventDraft;
    try {
      draft = JSON.parse(raw);
    } catch {
      localStorage.removeItem(DRAFT_KEY);
      restoreCheckedRef.current = true;
      return;
    }

    const savedAgo = Math.round((Date.now() - draft.savedAt) / 60000);
    const whenLabel =
      savedAgo < 1 ? "just now" : savedAgo === 1 ? "1 minute ago" : `${savedAgo} minutes ago`;

    confirm({
      title: "Resume your draft?",
      description: `You have an unfinished event ("${draft.title || "Untitled"}") saved ${whenLabel}. Continue where you left off?`,
      confirmLabel: "Resume",
      cancelLabel: "Start Fresh",
    }).then((shouldResume) => {
      if (shouldResume) {
        setEventType(draft.eventType);
        setRegistrationStart(draft.registrationStart ?? "");
        setRegistrationEnd(draft.registrationEnd ?? "");
        setTitle(draft.title);
        setDescription(draft.description);
        setCategory(draft.category);
        setStartDate(draft.startDate);
        setEndDate(draft.endDate);
        setCoverImage(draft.coverImage);
        setIsOnline(draft.isOnline);
        setOnlineLink(draft.onlineLink);
        setVenueName(draft.venueName);
        setAddress(draft.address);
        setDirections(draft.directions ?? "");
        setLat(draft.lat);
        setLng(draft.lng);
        setCity(draft.city);
        setState(draft.state);
        setCountry(draft.country);
        if (draft.countryIso) setCountryIso(draft.countryIso);
        if (draft.stateIso) setStateIso(draft.stateIso);
        setTiers(draft.tiers);
        setMultiDayCheckIn(draft.multiDayCheckIn);
        setApplicationRequired(draft.applicationRequired);
        setBulkTicketing(draft.bulkTicketing ?? false);
        setQuestions(draft.questions);
        setCheckoutFields(draft.checkoutFields ?? []);
        setPostPurchaseUrl(draft.postPurchaseUrl ?? "");
        setStep(draft.step);
      } else {
        localStorage.removeItem(DRAFT_KEY);
      }
      restoreCheckedRef.current = true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Autosave — debounced, skipped until the restore prompt above has been
  // resolved (so we never overwrite a real draft with blank initial state
  // while that confirm dialog is still waiting on the organizer).
  useEffect(() => {
    if (!restoreCheckedRef.current) return;
    const timeout = setTimeout(() => {
      const draft: EventDraft = {
        savedAt: Date.now(),
        eventType,
        registrationStart,
        registrationEnd,
        title,
        description,
        category,
        startDate,
        endDate,
        coverImage,
        isOnline,
        onlineLink,
        venueName,
        address,
        directions,
        lat,
        lng,
        city,
        state,
        country,
        countryIso,
        stateIso,
        tiers,
        multiDayCheckIn,
        applicationRequired,
        bulkTicketing,
        isUnlisted,
        questions,
        checkoutFields,
        postPurchaseUrl,
        step,
      };
      // Don't bother persisting a totally untouched form
      if (
        !title.trim() &&
        !description.trim() &&
        venueName.trim() === "" &&
        address.trim() === ""
      ) {
        return;
      }
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    }, 800);
    return () => clearTimeout(timeout);
  }, [
    eventType,
    registrationStart,
    registrationEnd,
    title,
    description,
    category,
    startDate,
    endDate,
    coverImage,
    isOnline,
    onlineLink,
    venueName,
    address,
    directions,
    lat,
    lng,
    city,
    state,
    country,
    countryIso,
    stateIso,
    tiers,
    multiDayCheckIn,
    applicationRequired,
    bulkTicketing,
    isUnlisted,
    questions,
    checkoutFields,
    postPurchaseUrl,
    step,
  ]);

  const step1Valid =
    title.trim().length > 0 &&
    stripHtml(description).trim().length >= 20 &&
    !!category &&
    !!startDate &&
    !!endDate &&
    new Date(endDate) > new Date(startDate);

  function handleStep1Next() {
    if (title.trim().length === 0) {
      toast.error("Please enter a title for your event.");
      return;
    }
    if (stripHtml(description).trim().length < 20) {
      toast.error("Description must be at least 20 characters.");
      return;
    }
    if (!category) {
      toast.error("Please select a category.");
      return;
    }
    if (!startDate) {
      toast.error("Please choose a start date.");
      return;
    }
    if (new Date(startDate) < new Date()) {
      toast.error("You can't pick a date in the past.");
      return;
    }
    if (!endDate) {
      toast.error("Please choose an end date.");
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      toast.error("End date must be after the start date.");
      return;
    }
    setStep(2);
  }

  const step2Valid = isOnline
    ? onlineLink.trim().length > 0
    : venueName.trim() && address.trim() && city.trim() && state.trim() && country.trim();

  const tiersValid =
    eventType === "invitation" ||
    tiers.every((t) => t.name.trim().length > 0 && Number(t.price) >= 1 && Number(t.qty) >= 1);

  function updateTier(i: number, patch: Partial<Tier>) {
    setTiers((prev) => prev.map((t, idx) => (idx === i ? { ...t, ...patch } : t)));
  }

  async function handleSubmit() {
    setSubmitError(null);
    if (!tiersValid) {
      setSubmitError("Please complete all tier fields.");
      return;
    }
    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        title,
        description,
        category,
        eventType,
        slug: slug.length >= 3 ? slug : undefined,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        isOnline,
      };
      const cleanedSponsors = cleanSponsorDrafts(sponsors);
      if (cleanedSponsors.length > 0) {
        body.sponsors = cleanedSponsors;
      }
      if (coverImage) {
        body.coverImage = coverImage;
      }
      if (multiDayCheckIn) {
        body.checkInMode = "multi-day";
        const perDay = Math.max(1, Math.floor(Number(checkInsPerDay) || 1));
        body.checkInsPerDay = perDay;
      }
      if (eventType === "invitation" && !isOnline && bulkTicketing) {
        body.bulkTicketing = true;
      }
      if (isUnlisted) {
        body.isUnlisted = true;
      }
      if (eventType === "invitation") {
        if (registrationStart)
          body.registrationStartDate = new Date(registrationStart).toISOString();
        if (registrationEnd) body.registrationEndDate = new Date(registrationEnd).toISOString();
        const limit = Number(attendeeLimit);
        if (attendeeLimit.trim() && Number.isInteger(limit) && limit > 0) {
          body.attendeeLimit = limit;
        }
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
      }
      if (isOnline) {
        body.onlineLink = onlineLink;
      } else {
        body.venue = {
          name: venueName,
          directions: directions.trim() || undefined,
          address,
          city,
          state,
          country,
          lat,
          lng,
        };
      }

      const extrasError = checkoutExtrasError(checkoutFields, postPurchaseUrl);
      if (extrasError) {
        setSubmitError(extrasError);
        setSubmitting(false);
        return;
      }
      if (checkoutFields.length > 0) {
        body.checkoutFields = checkoutFields.map((f) => ({
          id: f.id,
          label: f.label.trim(),
          type: f.type,
          required: f.required,
          options:
            f.type === "select"
              ? f.options
                  .split(",")
                  .map((o) => o.trim())
                  .filter(Boolean)
              : undefined,
        }));
      }
      if (postPurchaseUrl.trim()) body.postPurchaseUrl = postPurchaseUrl.trim();

      const created = await apiFetch<{ event: { _id: string; bulkTicketing?: boolean } }>(
        "/api/events",
        { method: "POST", body: JSON.stringify(body) },
      );
      const eventId = created.event._id;
      localStorage.removeItem(DRAFT_KEY);

      if (eventType === "paid") {
        for (const t of tiers) {
          await apiFetch(`/api/events/${eventId}/tiers`, {
            method: "POST",
            body: JSON.stringify({
              name: t.name,
              description: t.description || undefined,
              price: Math.round(Number(t.price) * 100),
              totalQuantity: Number(t.qty),
              salesStartDate: t.salesStartDate
                ? new Date(t.salesStartDate).toISOString()
                : undefined,
              salesEndDate: t.salesEndDate ? new Date(t.salesEndDate).toISOString() : undefined,
              groupDiscounts: GROUP_SIZES.filter((size) => t.groupDiscounts[size].enabled).map(
                (size) => ({
                  groupSize: size,
                  discountPerPerson: Math.round(Number(t.groupDiscounts[size].discount || 0) * 100),
                }),
              ),
            }),
          });
        }
      }

      if (eventType === "paid") {
        await apiFetch(`/api/events/${eventId}/publish`, { method: "PATCH" });
        toast.success("Event published and live!");
        navigate({
          to: "/organizer/events/$id/analytics",
          params: { id: eventId },
        });
      } else if (created.event.bulkTicketing) {
        toast.success("Event created! Now let's set up guest capacity.");
        navigate({
          to: "/organizer/events/$id/package",
          params: { id: eventId },
        });
      } else {
        try {
          await apiFetch(`/api/events/${eventId}/publish`, { method: "PATCH" });
          toast.success("Event published and live!");
          navigate({
            to: "/organizer/events/$id/analytics",
            params: { id: eventId },
          });
        } catch {
          toast.info("You've used your free events. Choose a guest package to publish.");
          navigate({
            to: "/organizer/events/$id/package",
            params: { id: eventId },
          });
        }
      }
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ?? "Something went wrong. Please try again.";
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      {ConfirmDialog}
      <div>
        <h1 className="font-display text-3xl text-ink sm:text-4xl">Create Event</h1>
        <StepIndicator step={step} />
      </div>

      <div className="rounded-2xl border border-border-warm bg-surface p-6">
        {step === 1 && (
          <div className="flex flex-col gap-5">
            <div>
              <Label>Event Type</Label>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <TypeCard
                  active={eventType === "paid"}
                  onClick={() => setEventType("paid")}
                  icon={<Ticket className="h-5 w-5" />}
                  label="Paid Event"
                  desc="Sell tickets with Paystack split payments"
                />
                <TypeCard
                  active={eventType === "invitation"}
                  onClick={() => setEventType("invitation")}
                  icon={<Mail className="h-5 w-5" />}
                  label="Invitation Event"
                  desc="Free RSVP for guests you invite"
                />
              </div>
            </div>

            <ImageUpload
              value={coverImage}
              onChange={setCoverImage}
              folder="event-covers"
              label="Cover Image (optional)"
            />
            <SponsorsEditor value={sponsors} onChange={setSponsors} />
            <Field label="Title">
              <Input
                placeholder="Lagos Tech Summit 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>

            <Field label="Description" hint={`${stripHtml(description).trim().length}/20 minimum`}>
              <RichTextEditor
                value={description}
                onChange={setDescription}
                placeholder="Tell attendees what to expect…"
              />
            </Field>

            <Field
              label="Event link"
              hint="This is the link you share. It follows the title; edit it if you want. It locks after publishing."
            >
              <EventLinkField title={title} value={slug} onChange={setSlug} />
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
                <p className="text-sm font-medium text-ink">Multi-day check-in</p>
                <p className="text-xs text-muted-ink">
                  For programs running across several days — each attendee can check in once per
                  day, instead of once in total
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

            {eventType === "invitation" && !isOnline && (
              <div className="flex items-center justify-between rounded-lg border border-border-warm p-3">
                <div>
                  <p className="text-sm font-medium text-ink">Issue tickets in bulk</p>
                  <p className="text-xs text-muted-ink">
                    Upload your attendee list (CSV) and download a QR ticket for each person — you
                    send them yourself. Bulk events are never free: publishing one needs a guest
                    package, and your free events don't apply.
                  </p>
                </div>
                <Switch checked={bulkTicketing} onCheckedChange={setBulkTicketing} />
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border-warm p-3">
              <div>
                <p className="text-sm font-medium text-ink">Keep this event private</p>
                <p className="text-xs text-muted-ink">
                  It won't appear on the events page or in search. Only people you send the link to
                  can find it — for private bookings, company events and invitation-only gatherings.
                  Anyone holding the link can still open it.
                </p>
              </div>
              <Switch checked={isUnlisted} onCheckedChange={setIsUnlisted} />
            </div>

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

            <div className="flex justify-end">
              <Button onClick={handleStep1Next}>Next →</Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center justify-between rounded-lg border border-border-warm p-3">
              <div>
                <p className="text-sm font-medium text-ink">Online event</p>
                <p className="text-xs text-muted-ink">
                  Hide venue and share a meeting link instead
                </p>
              </div>
              <Switch checked={isOnline} onCheckedChange={setIsOnline} />
            </div>

            {isOnline ? (
              <Field label="Online Link">
                <Input
                  placeholder="https://…"
                  value={onlineLink}
                  onChange={(e) => setOnlineLink(e.target.value)}
                />
              </Field>
            ) : (
              <>
                <Field label="Venue Name">
                  <Input value={venueName} onChange={(e) => setVenueName(e.target.value)} />
                </Field>
                <Field label="Country">
                  <Select value={countryIso} onValueChange={handleCountryChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map((c) => (
                        <SelectItem key={c.isoCode} value={c.isoCode}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="State">
                    <Select
                      value={stateIso}
                      onValueChange={handleStateChange}
                      disabled={!countryIso}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select state" />
                      </SelectTrigger>
                      <SelectContent>
                        {states.map((s) => (
                          <SelectItem key={s.isoCode} value={s.isoCode}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="City">
                    <Select value={city} onValueChange={setCity} disabled={!stateIso}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select city" />
                      </SelectTrigger>
                      <SelectContent>
                        {cities.map((c, i) => (
                          <SelectItem key={`${c.name}-${i}`} value={c.name}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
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

            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setStep(1)}>
                ← Back
              </Button>
              <Button disabled={!step2Valid} onClick={() => setStep(3)}>
                Next →
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-5">
            {eventType === "paid" ? (
              <>
                <div>
                  <Label>Ticket Tiers</Label>
                  <p className="mt-1 text-xs text-muted-ink">
                    Prices are in Naira (₦) and stored in kobo on submit.
                  </p>
                </div>
                <div className="flex flex-col gap-4">
                  {tiers.map((tier, i) => (
                    <div
                      key={i}
                      className="relative flex flex-col gap-3 rounded-xl border border-border-warm p-4"
                    >
                      {tiers.length > 1 && (
                        <button
                          type="button"
                          aria-label="Remove tier"
                          onClick={() => setTiers((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute right-3 top-3 text-muted-ink hover:text-brand-purple"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                      <Field label="Tier Name">
                        <Input
                          placeholder="Regular"
                          value={tier.name}
                          onChange={(e) => updateTier(i, { name: e.target.value })}
                        />
                      </Field>
                      <Field label="Description (optional)">
                        <Input
                          value={tier.description}
                          onChange={(e) => updateTier(i, { description: e.target.value })}
                        />
                      </Field>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Price (₦) — per person">
                          <Input
                            type="number"
                            min={1}
                            value={tier.price}
                            onChange={(e) => updateTier(i, { price: e.target.value })}
                          />
                        </Field>
                        <Field label="Total Quantity (seats)">
                          <Input
                            type="number"
                            min={1}
                            value={tier.qty}
                            onChange={(e) => updateTier(i, { qty: e.target.value })}
                          />
                        </Field>
                      </div>
                      <Field label="Group Discounts (optional — e.g. a discount for groups of 5 buying together)">
                        <div className="flex flex-col gap-2">
                          {GROUP_SIZES.map((size) => {
                            const gd = tier.groupDiscounts[size];
                            const perPerson = Number(tier.price) - Number(gd.discount || 0);
                            const bundleTotal = perPerson * size;
                            return (
                              <div
                                key={size}
                                className="flex items-center gap-3 rounded-lg border border-border-warm px-3 py-2"
                              >
                                <label className="flex items-center gap-2 text-sm text-ink">
                                  <input
                                    type="checkbox"
                                    checked={gd.enabled}
                                    onChange={(e) =>
                                      updateTier(i, {
                                        groupDiscounts: {
                                          ...tier.groupDiscounts,
                                          [size]: { ...gd, enabled: e.target.checked },
                                        },
                                      })
                                    }
                                  />
                                  Group of {size}
                                </label>
                                {gd.enabled && (
                                  <>
                                    <div className="flex items-center gap-1">
                                      <span className="text-xs text-muted-ink">₦ off/person</span>
                                      <Input
                                        type="number"
                                        min={0}
                                        className="h-8 w-24"
                                        value={gd.discount}
                                        onChange={(e) =>
                                          updateTier(i, {
                                            groupDiscounts: {
                                              ...tier.groupDiscounts,
                                              [size]: { ...gd, discount: e.target.value },
                                            },
                                          })
                                        }
                                      />
                                    </div>
                                    {Number(tier.price) > 0 && (
                                      <p className="text-xs text-muted-ink">
                                        ₦{bundleTotal.toLocaleString()} total (₦
                                        {perPerson.toLocaleString()}/person)
                                      </p>
                                    )}
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </Field>
                      <Field label="Sales dates (optional)">
                        <SalesWindowField
                          salesStart={tier.salesStartDate}
                          salesEnd={tier.salesEndDate}
                          eventStart={startDate}
                          onStartChange={(v) => updateTier(i, { salesStartDate: v })}
                          onEndChange={(v) => updateTier(i, { salesEndDate: v })}
                        />
                      </Field>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setTiers((prev) => [
                      ...prev,
                      {
                        name: "",
                        description: "",
                        price: "",
                        qty: "",
                        salesStartDate: "",
                        salesEndDate: "",
                        groupDiscounts: emptyGroupDiscounts(),
                      },
                    ])
                  }
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" /> Add Another Tier
                </Button>
              </>
            ) : (
              <div className="rounded-xl bg-sage/10 p-4 text-sm text-ink">
                {bulkTicketing ? (
                  <>
                    Bulk ticketing needs a guest package. You'll choose one right after creating the
                    event.
                    {cheapestPackage &&
                      ` Packages start at ${cheapestPackage.guests} guests for ₦${(cheapestPackage.totalCostKobo / 100).toLocaleString()}.`}
                  </>
                ) : freeTier === null ? (
                  <>Your event will be created and ready to publish from My Events.</>
                ) : freeTier.enabled && freeTier.eventsRemaining > 0 ? (
                  <>
                    This event is free. Creating it publishes it right away and uses 1 of your{" "}
                    {freeTier.eventsAllowed} free events ({freeTier.eventsRemaining} left). It
                    includes {attendeeLimit.trim() || freeTier.guestsPerEvent} attendees, and no
                    payment is needed.
                  </>
                ) : (
                  <>
                    {freeTier.enabled
                      ? `You've used all ${freeTier.eventsAllowed} of your free events. `
                      : ""}
                    Publishing this event needs a guest package. You'll choose one right after
                    creating it.
                    {cheapestPackage &&
                      ` Packages start at ${cheapestPackage.guests} guests for ₦${(cheapestPackage.totalCostKobo / 100).toLocaleString()}.`}
                  </>
                )}
              </div>
            )}

            {submitError && <p className="text-sm text-ember">{submitError}</p>}

            <Field label="Checkout extras (optional)">
              <CheckoutExtrasEditor
                fields={checkoutFields}
                onFieldsChange={setCheckoutFields}
                redirectUrl={postPurchaseUrl}
                onRedirectChange={setPostPurchaseUrl}
              />
            </Field>

            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => setStep(2)} disabled={submitting}>
                ← Back
              </Button>
              <Button onClick={handleSubmit} disabled={submitting || !tiersValid} className="gap-2">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Creating event…
                  </>
                ) : (
                  "Create Event"
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StepIndicator({ step }: { step: 1 | 2 | 3 }) {
  const labels = ["Step 1", "Step 2", "Step 3"];
  return (
    <div className="mt-3 flex items-center gap-3 font-mono text-[10px] uppercase tracking-widest text-muted-ink">
      {labels.map((label, i) => {
        const n = (i + 1) as 1 | 2 | 3;
        const active = step === n;
        const done = step > n;
        return (
          <div key={label} className="flex items-center gap-3">
            <span
              className={cn(
                "flex items-center gap-1.5",
                active || done ? "text-ink" : "text-muted-ink",
              )}
            >
              <span
                className={cn(
                  "inline-block h-2 w-2 rounded-full",
                  active ? "bg-brand-purple" : done ? "bg-ink" : "bg-border-warm",
                )}
              />
              {label}
            </span>
            {i < labels.length - 1 && <span>—</span>}
          </div>
        );
      })}
    </div>
  );
}

function TypeCard({
  active,
  onClick,
  icon,
  label,
  desc,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-colors",
        active
          ? "border-2 border-ink bg-ink/5"
          : "border-border-warm bg-transparent hover:border-ink/30",
      )}
    >
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink/10 text-ink">
        {icon}
      </span>
      <span className="font-sans text-sm font-semibold text-ink">{label}</span>
      <span className="text-xs text-muted-ink">{desc}</span>
    </button>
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
