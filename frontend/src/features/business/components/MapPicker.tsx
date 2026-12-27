import { useEffect, useRef, useState } from "react";

export type Place = { latitude: number; longitude: number; address?: string; area?: string; city?: string; state?: string; pincode?: string };

/* eslint-disable @typescript-eslint/no-explicit-any */
let loading: Promise<any> | null = null;

function loadMaps(key: string) {
  const w = window as any;
  if (w.google?.maps) return Promise.resolve(w.google);
  loading ??= new Promise((resolve, reject) => {
    w.__pyaareMaps = () => resolve(w.google);
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=__pyaareMaps&loading=async&libraries=marker,geocoding`;
    script.onerror = () => {
      loading = null;
      reject(new Error("maps"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

function toPlace(result: any, latitude: number, longitude: number): Place {
  const part = (type: string) => result?.address_components?.find((c: any) => c.types.includes(type))?.long_name;
  return {
    latitude,
    longitude,
    address: result?.formatted_address,
    area: part("sublocality_level_1") ?? part("sublocality") ?? part("neighborhood"),
    city: part("locality") ?? part("administrative_area_level_3"),
    state: part("administrative_area_level_1"),
    pincode: part("postal_code"),
  };
}

const SURAT = { lat: 21.1702, lng: 72.8311 };

/** Tap the map (or drag the pin) to set the location; the address parts are filled from Google. */
export default function MapPicker({ apiKey, latitude, longitude, onPick }: { apiKey: string; latitude?: number | null; longitude?: number | null; onPick: (p: Place) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    loadMaps(apiKey)
      .then(async (google) => {
        const { Map } = await google.maps.importLibrary("maps");
        const { Geocoder } = await google.maps.importLibrary("geocoding");
        if (gone || !box.current) return;
        const start = latitude && longitude ? { lat: latitude, lng: longitude } : SURAT;
        const map = new Map(box.current, { center: start, zoom: latitude ? 16 : 12, streetViewControl: false, mapTypeControl: false });
        const marker = new google.maps.Marker({ map, position: start, draggable: true });
        const move = async (position: any) => {
          marker.setPosition(position);
          const lat = Number(position.lat().toFixed(6));
          const lng = Number(position.lng().toFixed(6));
          const found = await new Geocoder().geocode({ location: position }).catch(() => null);
          pick.current(toPlace(found?.results?.[0], lat, lng));
        };
        map.addListener("click", (e: any) => move(e.latLng));
        marker.addListener("dragend", (e: any) => move(e.latLng));
      })
      .catch(() => setFailed(true));
    return () => {
      gone = true;
    };
    // The map is created once; later pin moves happen inside it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  if (failed) return <p className="text-sm text-ink-muted">The map could not load. Please type your address below.</p>;
  return <div ref={box} aria-label="Pick your location on the map" className="h-64 w-full rounded-lg border border-line" />;
}
