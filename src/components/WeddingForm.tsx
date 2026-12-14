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
import type { FieldDef, WeddingTemplate } from "@/lib/weddingApi";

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

function FieldRow({
  field,
  content,
  onSet,
}: {
  field: FieldDef;
  content: Content;
  onSet: (key: string, value: unknown) => void;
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
          <Select
            value={str(current) || field.default}
            onValueChange={(v) => onSet(field.key, v)}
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
          {help}
        </div>
      );
    }

    // Repeater rows and images are the next two pieces of work. Rendering a
    // marker rather than nothing, so a missing section is visible instead of
    // silently absent.
    case "list":
    case "image":
    case "gallery":
      return (
        <div className="rounded-lg border border-dashed border-border-warm p-4">
          <p className="text-sm font-medium text-ink">{field.label}</p>
          <p className="mt-0.5 text-xs text-muted-ink">Not editable yet</p>
        </div>
      );
  }
}

export function WeddingForm({
  template,
  value,
  onChange,
}: {
  template: WeddingTemplate;
  value: Content;
  onChange: (next: Content) => void;
}) {
  function onSet(key: string, v: unknown) {
    onChange({ ...value, [key]: v });
  }

  return (
    <div className="space-y-8">
      {template.groups.map((group) => {
        const fields = template.fields.filter(
          (f) => f.group === group.id && isVisible(f, value),
        );
        // A whole section can vanish — the faith group when a couple picks
        // "none", for instance. An empty heading would just puzzle them.
        if (fields.length === 0) return null;

        return (
          <section key={group.id}>
            <h2 className="font-display text-xl text-ink">{group.label}</h2>
            {group.help && <p className="mt-0.5 text-sm text-muted-ink">{group.help}</p>}
            <div className="mt-4 space-y-5 rounded-2xl border border-border-warm bg-surface p-5">
              {fields.map((f) => (
                <FieldRow key={f.key} field={f} content={value} onSet={onSet} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}