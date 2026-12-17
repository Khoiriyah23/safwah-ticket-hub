import { useEffect, useRef, useState } from "react";
import type mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

interface LocationPickerProps {
  lat: number;
  lng: number;
  onChange: (coords: { lat: number; lng: number }) => void;
}

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined;

export function LocationPicker({ lat, lng, onChange }: LocationPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  // Initialize the map once, loading mapbox-gl lazily so it never bloats
  // the main app bundle — only fetched when this component actually renders.
  useEffect(() => {
    if (!MAPBOX_TOKEN || !containerRef.current || mapRef.current) return;

    let cancelled = false;
    const timeoutId = setTimeout(() => {
      if (!cancelled && !mapRef.current) setError(true);
    }, 10000);

    import("mapbox-gl")
      .then((mod) => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        const mapboxgl = mod.default;

        mapboxgl.accessToken = MAPBOX_TOKEN;
        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: "mapbox://styles/mapbox/streets-v12",
          center: [lng, lat],
          zoom: 15,
        });
        map.addControl(new mapboxgl.NavigationControl(), "top-right");

        const marker = new mapboxgl.Marker({ color: "#7444D9", draggable: true })
          .setLngLat([lng, lat])
          .addTo(map);

        marker.on("dragend", () => {
          const pos = marker.getLngLat();
          onChangeRef.current({ lat: pos.lat, lng: pos.lng });
        });

        map.on("click", (e) => {
          marker.setLngLat(e.lngLat);
          onChangeRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        });

        mapRef.current = map;
        markerRef.current = marker;
        clearTimeout(timeoutId);
        setLoaded(true);

        // The pin starts at a default/city-center position even before the
        // organizer touches it — sync that up immediately so lat/lng are
        // never left undefined just because they accepted the default spot.
        onChangeRef.current({ lat, lng });
      })
      .catch(() => {
        if (!cancelled) {
          clearTimeout(timeoutId);
          setError(true);
        }
      });

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recenter the map + marker when lat/lng props change externally
  // (e.g. after selecting a new address search result)
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    mapRef.current.setCenter([lng, lat]);
    markerRef.current.setLngLat([lng, lat]);
  }, [lat, lng]);

  if (!MAPBOX_TOKEN) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-border-warm">
      <div ref={containerRef} className="h-64 w-full bg-muted" />
      <p className="border-t border-border-warm bg-surface px-3 py-2 text-xs text-muted-ink">
        {error
          ? "Map failed to load — you can still type your address above and save the event."
          : loaded
            ? "Drag the pin or tap the map to set the exact location."
            : "Loading map…"}
      </p>
    </div>
  );
}
