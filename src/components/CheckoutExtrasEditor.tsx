import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type CheckoutFieldDraft = {
  id: string;
  label: string;
  type: "text" | "textarea" | "select" | "number";
  required: boolean;
  options: string; // comma-separated, only used when type is "select"
};

const MAX_FIELDS = 8;

const newId = (): string => `f_${Math.random().toString(36).slice(2, 10)}`;

const LEVELS = "100 Level, 200 Level, 300 Level, 400 Level, 500 Level, 600 Level";

const PRESETS: { label: string; build: () => Omit<CheckoutFieldDraft, "id"> }[] = [
  {
    label: "Matric number",
    build: () => ({ label: "Matric number", type: "text", required: true, options: "" }),
  },
  {
    label: "Department",
    build: () => ({ label: "Department", type: "text", required: true, options: "" }),
  },
  {
    label: "Faculty",
    build: () => ({ label: "Faculty", type: "text", required: false, options: "" }),
  },
  {
    label: "Level",
    build: () => ({ label: "Level", type: "select", required: true, options: LEVELS }),
  },
];

const TYPE_LABELS: Record<CheckoutFieldDraft["type"], string> = {
  text: "Short answer",
  textarea: "Long answer",
  select: "Choose one",
  number: "Number",
};

const isHttps = (value: string): boolean => /^https:\/\/\S+$/i.test(value.trim());

/** Returns a plain-language problem with the extras, or null when they are fine. */
export function checkoutExtrasError(
  fields: CheckoutFieldDraft[],
  redirectUrl: string,
): string | null {
  for (const f of fields) {
    if (!f.label.trim()) return "Every checkout question needs a title.";
    if (f.type === "select") {
      const count = f.options
        .split(",")
        .map((o) => o.trim())
        .filter(Boolean).length;
      if (count < 2) return `"${f.label}" needs at least two choices, separated by commas.`;
    }
  }
  if (redirectUrl.trim() && !isHttps(redirectUrl)) {
    return "The after-booking link must start with https://";
  }
  return null;
}

/**
 * Optional extras for checkout: extra questions buyers answer (matric number,
 * department, level...) and a link they are sent to after booking (for example
 * a WhatsApp group). Collapsed by default so the create flow stays short.
 */
export function CheckoutExtrasEditor({
  fields,
  onFieldsChange,
  redirectUrl,
  onRedirectChange,
}: {
  fields: CheckoutFieldDraft[];
  onFieldsChange: (fields: CheckoutFieldDraft[]) => void;
  redirectUrl: string;
  onRedirectChange: (url: string) => void;
}) {
  const hasValues = fields.length > 0 || redirectUrl.trim() !== "";
  const [open, setOpen] = useState(hasValues);

  // A saved event or restored draft with extras should show them.
  useEffect(() => {
    if (hasValues) setOpen(true);
  }, [hasValues]);

  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-ink/15 px-3 py-2">
        <p className="text-xs text-muted-ink">
          Optional: ask buyers for details like matric number, and send them to your WhatsApp group
          after booking.
        </p>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
          Add extras
        </Button>
      </div>
    );
  }

  const update = (id: string, patch: Partial<CheckoutFieldDraft>) =>
    onFieldsChange(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const remove = (id: string) => onFieldsChange(fields.filter((f) => f.id !== id));

  const addPreset = (build: () => Omit<CheckoutFieldDraft, "id">) => {
    if (fields.length >= MAX_FIELDS) return;
    onFieldsChange([...fields, { id: newId(), ...build() }]);
  };

  const addCustom = () => {
    if (fields.length >= MAX_FIELDS) return;
    onFieldsChange([
      ...fields,
      { id: newId(), label: "", type: "text", required: false, options: "" },
    ]);
  };

  const linkBad = redirectUrl.trim() !== "" && !isHttps(redirectUrl);
  const full = fields.length >= MAX_FIELDS;

  return (
    <div className="flex flex-col gap-5 rounded-xl border border-ink/10 p-3">
      <div className="flex flex-col gap-3">
        <div>
          <p className="text-sm font-medium text-ink">Questions for buyers</p>
          <p className="text-xs text-muted-ink">
            Name, email and phone are always collected. Add anything else you need. You will see the
            answers on your attendee list.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <Button
              key={p.label}
              type="button"
              variant="outline"
              size="sm"
              disabled={
                full || fields.some((f) => f.label.trim().toLowerCase() === p.label.toLowerCase())
              }
              onClick={() => addPreset(p.build)}
            >
              + {p.label}
            </Button>
          ))}
        </div>

        {fields.map((f) => (
          <div key={f.id} className="flex flex-col gap-2 rounded-lg border border-ink/10 p-3">
            <div className="flex items-center gap-2">
              <Input
                value={f.label}
                placeholder="Question (e.g. Matric number)"
                maxLength={80}
                onChange={(e) => update(f.id, { label: e.target.value })}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Remove question"
                onClick={() => remove(f.id)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={f.type}
                onChange={(e) =>
                  update(f.id, { type: e.target.value as CheckoutFieldDraft["type"] })
                }
                className="rounded-xl border border-ink/20 bg-transparent px-3 py-2 text-sm text-ink"
              >
                {(Object.keys(TYPE_LABELS) as CheckoutFieldDraft["type"][]).map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={f.required}
                  onChange={(e) => update(f.id, { required: e.target.checked })}
                />
                Required
              </label>
            </div>
            {f.type === "select" && (
              <Input
                value={f.options}
                placeholder="Choices, separated by commas"
                onChange={(e) => update(f.id, { options: e.target.value })}
              />
            )}
          </div>
        ))}

        <div>
          <Button type="button" variant="outline" size="sm" disabled={full} onClick={addCustom}>
            <Plus className="h-4 w-4" /> Add your own question
          </Button>
          {full && (
            <p className="mt-1 text-xs text-muted-ink">You can add up to {MAX_FIELDS} questions.</p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div>
          <p className="text-sm font-medium text-ink">After booking</p>
          <p className="text-xs text-muted-ink">
            Add a link such as your WhatsApp group. Buyers see a button for it on their confirmation
            page and in their ticket email.
          </p>
        </div>
        <Input
          value={redirectUrl}
          placeholder="https://chat.whatsapp.com/..."
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => onRedirectChange(e.target.value)}
        />
        {linkBad && <p className="text-xs text-ember">The link must start with https://</p>}
      </div>

      <div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            onFieldsChange([]);
            onRedirectChange("");
            setOpen(false);
          }}
        >
          Remove extras
        </Button>
      </div>
    </div>
  );
}
