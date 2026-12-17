import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import {
  CheckoutExtrasEditor,
  checkoutExtrasError,
  type CheckoutFieldDraft,
} from "@/components/CheckoutExtrasEditor";

type SavedField = {
  id: string;
  label: string;
  type: string;
  required: boolean;
  options?: string[];
};

type ExtrasResponse = {
  checkoutFields: SavedField[];
  postPurchaseUrl: string | null;
};

const toDrafts = (fields: SavedField[]): CheckoutFieldDraft[] =>
  fields.map((f) => ({
    id: f.id,
    label: f.label,
    type: (["text", "textarea", "select", "number"].includes(f.type)
      ? f.type
      : "text") as CheckoutFieldDraft["type"],
    required: f.required,
    options: (f.options ?? []).join(", "),
  }));

const snapshot = (fields: CheckoutFieldDraft[], url: string): string =>
  JSON.stringify({ fields, url: url.trim() });

/**
 * Edit-page card for the event's checkout questions and after-booking link.
 * It has its own Save button and its own endpoints, so it keeps working
 * after tickets are sold (for example to replace a full WhatsApp group).
 */
export function EventExtrasCard({ eventId }: { eventId: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [fields, setFields] = useState<CheckoutFieldDraft[]>([]);
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const saved = useRef("");

  useEffect(() => {
    let cancelled = false;
    apiFetch<ExtrasResponse>(`/api/event-extras/${eventId}`)
      .then((res) => {
        if (cancelled) return;
        const drafts = toDrafts(res.checkoutFields ?? []);
        const link = res.postPurchaseUrl ?? "";
        setFields(drafts);
        setUrl(link);
        saved.current = snapshot(drafts, link);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const dirty = loaded && snapshot(fields, url) !== saved.current;

  async function handleSave() {
    const problem = checkoutExtrasError(fields, url);
    if (problem) {
      toast.error(problem);
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/api/event-extras/${eventId}`, {
        method: "PATCH",
        body: JSON.stringify({
          checkoutFields: fields.map((f) => ({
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
          })),
          postPurchaseUrl: url.trim() || null,
        }),
      });
      saved.current = snapshot(fields, url);
      toast.success("Checkout extras saved.");
    } catch (err) {
      toast.error((err as { message?: string })?.message ?? "Could not save checkout extras.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border-warm bg-surface p-5">
      <div>
        <h2 className="font-display text-lg text-ink">Checkout extras</h2>
        <p className="text-xs text-muted-ink">
          Extra questions for buyers and the link they get after booking. You can change these any
          time, even after tickets are sold. Changes apply to new buyers.
        </p>
      </div>

      {failed && <p className="text-sm text-ember">Could not load checkout extras.</p>}
      {!loaded && !failed && <div className="h-16 animate-pulse rounded-xl bg-muted" />}

      {loaded && (
        <>
          <CheckoutExtrasEditor
            fields={fields}
            onFieldsChange={setFields}
            redirectUrl={url}
            onRedirectChange={setUrl}
          />
          <div className="flex justify-end">
            <Button type="button" disabled={!dirty || saving} onClick={handleSave}>
              {saving ? "Saving..." : "Save extras"}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
