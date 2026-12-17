import { ProductEventsPicker, type EventOption } from "@/components/ProductEventsPicker";
import {
  ColorVariantsEditor,
  type ColorDraft,
  type VariantDraft,
} from "@/components/ColorVariantsEditor";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus, Trash2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ImageUpload } from "@/components/ImageUpload";
import {
  fetchMerchItems,
  createMerchItem,
  updateMerchItem,
  deleteMerchItem,
  naira,
  type ApiMerchItem,
  apiFetch,
  type OrganizerEventsResponse,
} from "@/lib/api";

export const Route = createFileRoute("/organizer/merch")({
  head: () => ({ meta: [{ title: "Shop · Organizer · Safwah" }] }),
  component: OrganizerMerchPage,
});

type Draft = {
  name: string;
  description: string;
  priceNaira: string;
  stock: string;
  image: string;
  variants: VariantDraft[];
  colors: ColorDraft[];
  eventScope: "all" | "selected";
  events: string[];
};

const emptyDraft: Draft = {
  name: "",
  description: "",
  priceNaira: "",
  stock: "",
  image: "",
  variants: [],
  colors: [],
  eventScope: "all",
  events: [],
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function OrganizerMerchPage() {
  const [items, setItems] = useState<ApiMerchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [myEvents, setMyEvents] = useState<EventOption[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);

  // The organizer's events, for the "where should this product show?" picker.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all: EventOption[] = [];
        for (let page = 1; page <= 10; page++) {
          const res = await apiFetch<OrganizerEventsResponse & { totalPages?: number }>(
            `/api/organizers/events?limit=50&page=${page}`,
          );
          all.push(
            ...res.events.map((e) => ({
              _id: e._id,
              title: e.title,
              startDate: e.startDate,
              status: e.status,
            })),
          );
          if (page >= (res.totalPages ?? 1)) break;
        }
        if (!cancelled) setMyEvents(all);
      } catch {
        /* the picker just shows no events */
      } finally {
        if (!cancelled) setEventsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function load() {
    setLoading(true);
    fetchMerchItems()
      .then(setItems)
      .catch(() => toast.error("Could not load your shop products."))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  function startCreate() {
    setEditingId(null);
    setDraft(emptyDraft);
    setShowForm(true);
  }

  function startEdit(item: ApiMerchItem) {
    setEditingId(item._id);
    setDraft({
      name: item.name,
      description: item.description ?? "",
      priceNaira: String(item.price / 100),
      stock: String(item.stock),
      image: item.images[0] ?? "",
      variants: item.variants.map((v) => ({
        label: v.label,
        size: v.size,
        color: v.color,
        stock: String(v.stock),
      })),
      colors: (item.colors ?? []).map((c) => ({ name: c.name, hex: c.hex })),
      eventScope: (item.events ?? []).length > 0 ? "selected" : "all",
      events: item.events ?? [],
    });
    setShowForm(true);
  }

  async function handleSave() {
    if (!draft.name.trim()) return toast.error("Item name is required.");
    if (draft.eventScope === "selected" && draft.events.length === 0) {
      return toast.error("Pick at least one event, or choose All my events.");
    }
    const price = Math.round(Number(draft.priceNaira) * 100);
    if (!price || price < 0) return toast.error("Enter a valid price.");
    const stock = Math.max(0, Math.floor(Number(draft.stock) || 0));

    const validVariants = draft.variants
      .filter((v) => v.label.trim())
      .map((v) => ({
        label: v.label.trim(),
        size: v.size,
        color: v.color,
        stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
      }));

    const payload = {
      name: draft.name.trim(),
      description: draft.description.trim() || undefined,
      price,
      stock,
      images: draft.image ? [draft.image] : [],
      variants: validVariants,
      colors: draft.colors,
      events: draft.eventScope === "all" ? [] : draft.events,
    };

    setSaving(true);
    try {
      if (editingId) {
        const updated = await updateMerchItem(editingId, payload);
        setItems((prev) => prev.map((i) => (i._id === editingId ? updated : i)));
        toast.success("Product updated.");
      } else {
        const created = await createMerchItem(payload);
        setItems((prev) => [created, ...prev]);
        toast.success("Product added.");
      }
      setShowForm(false);
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Could not save item.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(item: ApiMerchItem) {
    try {
      const updated = await updateMerchItem(item._id, { isActive: !item.isActive } as never);
      setItems((prev) => prev.map((i) => (i._id === item._id ? updated : i)));
    } catch {
      toast.error("Could not update item.");
    }
  }

  async function handleDelete(itemId: string) {
    if (!confirm("Retire this product? It will no longer be available for sale.")) return;
    try {
      await deleteMerchItem(itemId);
      setItems((prev) => prev.filter((i) => i._id !== itemId));
      toast.success("Item retired.");
    } catch {
      toast.error("Could not retire item.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl text-ink sm:text-4xl">Shop</h1>
        <Button onClick={startCreate} className="gap-2">
          <Plus className="h-4 w-4" /> Add Item
        </Button>
      </div>

      {showForm && (
        <div className="flex flex-col gap-4 rounded-2xl border border-border-warm bg-surface p-6">
          <ImageUpload
            value={draft.image}
            onChange={(url) => setDraft((d) => ({ ...d, image: url }))}
            folder="merch-images"
            label="Item Image"
          />
          <Field label="Name">
            <Input
              value={draft.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder="e.g. BootCamp Hoodie"
            />
          </Field>
          <Field label="Description (optional)">
            <Textarea
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Price (₦)">
              <Input
                type="number"
                min={0}
                value={draft.priceNaira}
                onChange={(e) => setDraft((d) => ({ ...d, priceNaira: e.target.value }))}
              />
            </Field>
            <Field label="Stock">
              <Input
                type="number"
                min={0}
                value={draft.stock}
                onChange={(e) => setDraft((d) => ({ ...d, stock: e.target.value }))}
              />
            </Field>
          </div>
          <ColorVariantsEditor
            key={editingId ?? "new"}
            colors={draft.colors}
            variants={draft.variants}
            onChange={(next) =>
              setDraft((d) => ({ ...d, colors: next.colors, variants: next.variants }))
            }
          />

          <ProductEventsPicker
            scope={draft.eventScope}
            selected={draft.events}
            events={myEvents}
            loading={eventsLoading}
            onChange={(next) =>
              setDraft((d) => ({ ...d, eventScope: next.scope, events: next.selected }))
            }
          />

          <div className="flex gap-2">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : editingId ? "Save Changes" : "Add Item"}
            </Button>
            <Button variant="outline" onClick={() => setShowForm(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {loading && <p className="text-sm text-muted-ink">Loading…</p>}

      {!loading && items.length === 0 && !showForm && (
        <div className="rounded-2xl border border-border-warm bg-surface p-8 text-center text-sm text-muted-ink">
          No products yet. Add your first one to start selling to attendees.
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <article
            key={item._id}
            className="flex flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface shadow-sm"
          >
            <div className="relative aspect-video w-full bg-muted">
              {item.images[0] ? (
                <img src={item.images[0]} alt={item.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink/10 to-ink/5 font-display text-lg text-ink/30">
                  No Image
                </div>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-2 p-5">
              <h3 className="font-display text-lg font-semibold text-ink">{item.name}</h3>
              <p className="text-sm font-semibold text-ink">
                {naira(Math.round(item.price / 100))}
              </p>
              <p className="text-xs text-muted-ink">Stock: {item.stock}</p>
              <p className="line-clamp-2 text-xs text-muted-ink">
                {(item.events ?? []).length === 0
                  ? "Shows in: all events"
                  : `Shows in: ${
                      (item.events ?? [])
                        .map((id) => myEvents.find((e) => e._id === id)?.title)
                        .filter(Boolean)
                        .join(", ") || `${(item.events ?? []).length} event(s)`
                    }`}
              </p>
              <div className="mt-2 flex items-center justify-between border-t border-border-warm pt-3">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={item.isActive}
                    onCheckedChange={() => handleToggleActive(item)}
                  />
                  <span className="text-xs text-muted-ink">
                    {item.isActive ? "Active" : "Hidden"}
                  </span>
                </div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" onClick={() => startEdit(item)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => handleDelete(item._id)}>
                    <Trash2 className="h-4 w-4 text-ember" />
                  </Button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
