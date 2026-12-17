import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { WeddingImages } from "@/components/WeddingImages";
import type { FieldDef, ListItemField, WeddingTemplate } from "@/lib/weddingApi";

type Content = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));

/**
 * A field with showWhen appears only when every condition holds. The backend
 * applies the same rule when deciding whether `required` bites at publish, so
 * a hidden field is never demanded — the two must agree.
 */
function isVisible(field: FieldDef, content: Content): boolean {
  if (!field.showWhen?.length) return true;
  return field.showWhen.every((c) => c.equals.includes(str(content[c.key])));
}

type Row = Record<string, unknown>;
type ListField = Extract<FieldDef, { type: "list" }>;

/** An item hidden by showWhen is one the server fills in — a library verse
 *  resolves its own words, so asking for them would be noise. */
const itemVisible = (item: ListItemField, row: Row): boolean =>
  !item.showWhen || item.showWhen.equals.includes(str(row[item.showWhen.key]));

const itemDemanded = (item: ListItemField, row: Row): boolean =>
  item.requiredWhen
    ? item.requiredWhen.equals.includes(str(row[item.requiredWhen.key]))
    : Boolean(item.required);

/** Values a freshly added row starts with, from whichever items declare one. */
const blankRow = (field: ListField): Row =>
  Object.fromEntries(
    field.itemFields.filter((i) => i.default != null).map((i) => [i.key, i.default]),
  );

function ListRows({
  field,
  rows,
  onRows,
  faith,
}: {
  field: ListField;
  rows: Row[];
  onRows: (next: Row[]) => void;
  faith: string;
}) {
  const put = (index: number, key: string, value: unknown) =>
    onRows(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));

  const move = (index: number, by: number) => {
    const to = index + by;
    if (to < 0 || to >= rows.length) return;
    const next = [...rows];
    [next[index], next[to]] = [next[to], next[index]];
    onRows(next);
  };

  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={index} className="rounded-xl border border-border-warm bg-paper p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-ink">
              {index + 1}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Move up"
                disabled={index === 0}
                onClick={() => move(index, -1)}
                className="rounded p-1 text-muted-ink hover:bg-ink/5 disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Move down"
                disabled={index === rows.length - 1}
                onClick={() => move(index, 1)}
                className="rounded p-1 text-muted-ink hover:bg-ink/5 disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Remove"
                onClick={() => onRows(rows.filter((_, i) => i !== index))}
                className="rounded p-1 text-muted-ink hover:bg-ink/5 hover:text-destructive"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {field.itemFields
              .filter((item) => itemVisible(item, row))
              .map((item) => {
                const id = `${field.key}-${index}-${item.key}`;
                const current = str(row[item.key]);
                const itemLabel = (
                  <Label htmlFor={id} className="text-xs font-medium text-ink">
                    {item.label}
                    {itemDemanded(item, row) && <span className="ml-1 text-muted-ink">*</span>}
                  </Label>
                );

                if (item.type === "select") {
                  const options = (item.options ?? []).filter(
                    (o) => !o.tradition || !faith || faith === "none" || o.tradition === faith,
                  );
                  return (
                    <div key={item.key} className="space-y-1">
                      {itemLabel}
                      <Select
                        value={current || item.default || ""}
                        onValueChange={(v) => put(index, item.key, v)}
                      >
                        <SelectTrigger id={id} className="bg-surface">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {options.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                }

                if (item.type === "textarea") {
                  return (
                    <div key={item.key} className="space-y-1">
                      {itemLabel}
                      <Textarea
                        id={id}
                        rows={3}
                        value={current}
                        maxLength={item.maxLength}
                        placeholder={item.placeholder}
                        onChange={(e) => put(index, item.key, e.target.value)}
                      />
                    </div>
                  );
                }

                if (item.type === "color") {
                  return (
                    <div key={item.key} className="space-y-1">
                      {itemLabel}
                      <div className="flex items-center gap-2">
                        <input
                          id={id}
                          type="color"
                          value={current || item.default || "#000000"}
                          onChange={(e) => put(index, item.key, e.target.value)}
                          className="h-9 w-12 cursor-pointer rounded border border-border-warm bg-transparent p-1"
                        />
                        <Input
                          aria-label={`${item.label} hex value`}
                          value={current || item.default || ""}
                          onChange={(e) => put(index, item.key, e.target.value)}
                          className="w-32 font-mono text-sm"
                        />
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={item.key} className="space-y-1">
                    {itemLabel}
                    <Input
                      id={id}
                      type={item.type === "time" ? "time" : "text"}
                      value={current}
                      maxLength={item.maxLength}
                      placeholder={item.placeholder}
                      onChange={(e) => put(index, item.key, e.target.value)}
                    />
                  </div>
                );
              })}
          </div>
        </div>
      ))}

      {rows.length < field.max ? (
        <button
          type="button"
          onClick={() => onRows([...rows, blankRow(field)])}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-warm py-3 text-sm text-muted-ink transition-colors hover:bg-ink/5 hover:text-ink"
        >
          <Plus className="h-4 w-4" />
          {field.addLabel}
        </button>
      ) : (
        <p className="text-xs text-muted-ink">That's the most you can add here ({field.max}).</p>
      )}
    </div>
  );
}

function FieldRow({
  field,
  content,
  onSet,
  siteId,
}: {
  field: FieldDef;
  content: Content;
  onSet: (key: string, value: unknown) => void;
  siteId: string;
}) {
  const id = `f-${field.key}`;
  const current = content[field.key];

  const label = (
    <Label htmlFor={id} className="text-sm font-medium text-ink">
      {field.label}
      {field.required && <span className="ml-1 text-muted-ink">*</span>}
    </Label>
  );

  const help = field.help && <p className="text-xs text-muted-ink">{field.help}</p>;

  switch (field.type) {
    case "text":
    case "date":
    case "time":
    case "url":
      return (
        <div className="space-y-1.5">
          {label}
          <Input
            id={id}
            type={field.type === "text" ? "text" : field.type}
            value={str(current)}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            onChange={(e) => onSet(field.key, e.target.value)}
          />
          {help}
        </div>
      );

    case "textarea":
      return (
        <div className="space-y-1.5">
          {label}
          <Textarea
            id={id}
            rows={4}
            value={str(current)}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            onChange={(e) => onSet(field.key, e.target.value)}
          />
          {help}
        </div>
      );

    case "color":
      return (
        <div className="space-y-1.5">
          {label}
          <div className="flex items-center gap-2">
            <input
              id={id}
              type="color"
              value={str(current) || field.default}
              onChange={(e) => onSet(field.key, e.target.value)}
              className="h-9 w-12 cursor-pointer rounded border border-border-warm bg-transparent p-1"
            />
            <Input
              aria-label={`${field.label} hex value`}
              value={str(current) || field.default}
              onChange={(e) => onSet(field.key, e.target.value)}
              className="w-32 font-mono text-sm"
            />
          </div>
          {help}
        </div>
      );

    case "boolean":
      return (
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            {label}
            {help}
          </div>
          <Switch
            id={id}
            checked={typeof current === "boolean" ? current : field.default}
            onCheckedChange={(checked) => onSet(field.key, checked)}
          />
        </div>
      );

    case "select": {
      // Options may carry a tradition. Once a couple has chosen theirs,
      // showing the other one's is noise at best.
      const faith = str(content.faith);
      const options = field.options.filter(
        (o) => !o.tradition || !faith || faith === "none" || o.tradition === faith,
      );
      return (
        <div className="space-y-1.5">
          {label}
          <Select value={str(current) || field.default} onValueChange={(v) => onSet(field.key, v)}>
            <SelectTrigger id={id} className="bg-surface">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {help}
        </div>
      );
    }

    // Repeater rows and images are the next two pieces of work. Rendering a
    // marker rather than nothing, so a missing section is visible instead of
    // silently absent.
    case "list":
      return (
        <div className="space-y-1.5">
          {label}
          {help}
          <ListRows
            field={field}
            rows={Array.isArray(current) ? (current as Row[]) : []}
            onRows={(next) => onSet(field.key, next)}
            faith={str(content.faith)}
          />
        </div>
      );

    case "image":
      return (
        <div className="space-y-1.5">
          {label}
          <WeddingImages
            siteId={siteId}
            values={str(current) ? [str(current)] : []}
            onValues={(next) => onSet(field.key, next[0] ?? "")}
            max={1}
          />
          {help}
        </div>
      );

    case "gallery":
      return (
        <div className="space-y-1.5">
          {label}
          <WeddingImages
            siteId={siteId}
            values={Array.isArray(current) ? (current as string[]) : []}
            onValues={(next) => onSet(field.key, next)}
            max={field.max}
          />
          {help}
        </div>
      );
  }
}

export function WeddingForm({
  template,
  value,
  onChange,
  siteId,
}: {
  template: WeddingTemplate;
  value: Content;
  onChange: (next: Content) => void;
  siteId: string;
}) {
  function onSet(key: string, v: unknown) {
    onChange({ ...value, [key]: v });
  }

  return (
    <div className="space-y-8">
      {template.groups.map((group) => {
        const fields = template.fields.filter((f) => f.group === group.id && isVisible(f, value));
        // A whole section can vanish — the faith group when a couple picks
        // "none", for instance. An empty heading would just puzzle them.
        if (fields.length === 0) return null;

        return (
          <section key={group.id}>
            <h2 className="font-display text-xl text-ink">{group.label}</h2>
            {group.help && <p className="mt-0.5 text-sm text-muted-ink">{group.help}</p>}
            <div className="mt-4 space-y-5 rounded-2xl border border-border-warm bg-surface p-5">
              {fields.map((f) => (
                <FieldRow key={f.key} field={f} content={value} onSet={onSet} siteId={siteId} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
