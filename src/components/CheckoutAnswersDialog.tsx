import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ApplicationQuestion } from "@/lib/api";

export type CheckoutAnswerInput = { questionId: string; value: string };

const isNumber = (v: string): boolean => /^-?\d+(\.\d+)?$/.test(v.trim());

/**
 * Asks the buyer the organizer's checkout questions (matric number,
 * department, level...) before they continue. The server checks the
 * answers again; this just gives quick, friendly feedback.
 */
export function CheckoutAnswersDialog({
  open,
  fields,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  open: boolean;
  fields: ApplicationQuestion[];
  submitLabel: string;
  onSubmit: (answers: CheckoutAnswerInput[]) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues({});
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  function submit() {
    for (const f of fields) {
      const v = (values[f.id] ?? "").trim();
      if (!v) {
        if (f.required) {
          setError(`Please answer "${f.label}".`);
          return;
        }
        continue;
      }
      if (f.type === "select" && !(f.options ?? []).includes(v)) {
        setError(`Please choose an option for "${f.label}".`);
        return;
      }
      if (f.type === "number" && !isNumber(v)) {
        setError(`"${f.label}" must be a number.`);
        return;
      }
    }
    setError(null);
    onSubmit(
      fields
        .map((f) => ({ questionId: f.id, value: (values[f.id] ?? "").trim() }))
        .filter((a) => a.value !== ""),
    );
  }

  const setValue = (id: string, v: string) => setValues((prev) => ({ ...prev, [id]: v }));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="A few details"
      onClick={onCancel}
    >
      <form
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-2xl bg-surface p-5 shadow-lg sm:max-w-md sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2 className="font-display text-xl text-ink">A few details</h2>
        <p className="mt-1 text-sm text-muted-ink">
          The organizer asks for this before you continue.
        </p>

        <div className="mt-4 flex flex-col gap-4">
          {fields.map((f, i) => (
            <div key={f.id} className="flex flex-col gap-1.5">
              <label htmlFor={`co-${f.id}`} className="text-sm font-medium text-ink">
                {f.label}
                {f.required ? (
                  <span className="text-ember"> *</span>
                ) : (
                  <span className="text-xs font-normal text-muted-ink"> (optional)</span>
                )}
              </label>

              {f.type === "select" ? (
                <select
                  id={`co-${f.id}`}
                  value={values[f.id] ?? ""}
                  onChange={(e) => setValue(f.id, e.target.value)}
                  className="rounded-xl border border-ink/20 bg-transparent px-3 py-2 text-sm text-ink"
                >
                  <option value="">Select…</option>
                  {(f.options ?? []).map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : f.type === "textarea" ? (
                <textarea
                  id={`co-${f.id}`}
                  rows={3}
                  maxLength={1000}
                  value={values[f.id] ?? ""}
                  onChange={(e) => setValue(f.id, e.target.value)}
                  className="rounded-xl border border-ink/20 bg-transparent px-3 py-2 text-sm text-ink"
                />
              ) : (
                <Input
                  id={`co-${f.id}`}
                  autoFocus={i === 0}
                  maxLength={f.type === "number" ? 30 : 200}
                  inputMode={f.type === "number" ? "decimal" : undefined}
                  value={values[f.id] ?? ""}
                  onChange={(e) => setValue(f.id, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>

        {error && <p className="mt-3 text-sm text-ember">{error}</p>}

        <div className="mt-5 flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">{submitLabel}</Button>
        </div>
      </form>
    </div>
  );
}
