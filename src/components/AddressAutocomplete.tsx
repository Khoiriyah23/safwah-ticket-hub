import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface MapboxFeature {
  id: string;
  place_name: string;
  center: [number, number]; // [lng, lat]
}

interface AddressAutocompleteProps {
  value: string;
  onChange: (address: string) => void;
  onSelect: (result: { address: string; lat: number; lng: number }) => void;
  countryIso?: string; // ISO 3166-1 alpha-2, e.g. "NG" — biases/restricts results
  proximityLat?: number; // biases results toward this point (e.g. the organizer's selected city)
  proximityLng?: number;
  placeholder?: string;
}

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

export function AddressAutocomplete({
  value,
  onChange,
  onSelect,
  countryIso,
  proximityLat,
  proximityLng,
  placeholder,
}: AddressAutocompleteProps) {
  const [results, setResults] = useState<MapboxFeature[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!MAPBOX_TOKEN || value.trim().length < 3) {
      setResults([]);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          access_token: MAPBOX_TOKEN,
          autocomplete: "true",
          types: "address,poi,place,locality,neighborhood",
          limit: "6",
        });
        if (countryIso) params.set("country", countryIso.toLowerCase());
        if (proximityLat !== undefined && proximityLng !== undefined) {
          params.set("proximity", `${proximityLng},${proximityLat}`);
        }

        const res = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(value)}.json?${params.toString()}`,
        );
        const data = await res.json();
        setResults(data.features ?? []);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value, countryIso, proximityLat, proximityLng]);

  function handleSelect(feature: MapboxFeature) {
    onChange(feature.place_name);
    onSelect({
      address: feature.place_name,
      lng: feature.center[0],
      lat: feature.center[1],
    });
    setOpen(false);
    setResults([]);
  }

  return (
    <div className="relative">
      <Input
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          // Delay closing so a click on a suggestion registers first
          blurTimeoutRef.current = setTimeout(() => setOpen(false), 150);
        }}
        placeholder={placeholder ?? "Start typing an address…"}
        autoComplete="off"
      />
      {loading && (
        <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-ink" />
      )}
      {open && results.length > 0 && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-border-warm bg-surface shadow-lg">
          {results.map((feature) => (
            <button
              key={feature.id}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSelect(feature)}
              className={cn(
                "flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm text-ink hover:bg-brand-purple/5",
              )}
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-ink" />
              <span>{feature.place_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
