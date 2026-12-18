import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin, Sparkles } from 'lucide-react';
import { searchCatalogPlaces, type CatalogPlace } from '../utils/placesCatalog';

interface PlaceAutocompleteInputProps {
  value: string;
  onChange: (value: string, coords?: { lat: number; lng: number }) => void;
  placeholder?: string;
  id?: string;
  ariaLabel?: string;
  className?: string;
}

interface GooglePlacePrediction {
  placeId: string;
  mainText?: { text: string };
  secondaryText?: { text: string };
  text: { text: string };
  toPlace: () => {
    fetchFields: (opts: { fields: string[] }) => Promise<void>;
    displayName?: string;
    location?: { lat: () => number; lng: () => number };
  };
}

interface UnifiedSuggestion {
  key: string;
  label: string;
  sublabel: string;
  lat?: number;
  lng?: number;
  isGoogle?: boolean;
  prediction?: GooglePlacePrediction;
}

export function PlaceAutocompleteInput({
  value,
  onChange,
  placeholder = 'e.g. Goa, Bali, Santorini...',
  id,
  ariaLabel = 'Destination search',
  className = '',
}: PlaceAutocompleteInputProps) {
  const placesLib = useMapsLibrary('places') as unknown as {
    AutocompleteSessionToken: new () => unknown;
    AutocompleteSuggestion: {
      fetchAutocompleteSuggestions: (req: {
        input: string;
        sessionToken: unknown;
      }) => Promise<{ suggestions: Array<{ placePrediction?: GooglePlacePrediction }> }>;
    };
  } | null;
  const [open, setOpen] = useState(false);
  const [googleSuggestions, setGoogleSuggestions] = useState<UnifiedSuggestion[]>([]);
  const sessionTokenRef = useRef<unknown>(null);
  const lastFetchedRef = useRef<string>('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  const catalogMatches: UnifiedSuggestion[] = searchCatalogPlaces(value, 6).map((p: CatalogPlace) => ({
    key: `cat-${p.id}`,
    label: p.name,
    sublabel: `${p.stateOrRegion}, ${p.country} · ${p.category}`,
    lat: p.lat,
    lng: p.lng,
    isGoogle: false,
  }));

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const trimmed = value.trim();
    if (!placesLib || trimmed.length < 2) {
      setGoogleSuggestions([]);
      return;
    }
    if (lastFetchedRef.current === trimmed) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      lastFetchedRef.current = trimmed;
      try {
        const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new AutocompleteSessionToken();
        }
        const res = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: trimmed,
          sessionToken: sessionTokenRef.current,
        });
        if (cancelled) return;
        const mapped: UnifiedSuggestion[] = res.suggestions
          .filter((s: { placePrediction?: GooglePlacePrediction }) => Boolean(s.placePrediction))
          .slice(0, 5)
          .map((s: { placePrediction?: GooglePlacePrediction }) => ({
            key: `gmp-${s.placePrediction!.placeId}`,
            label: s.placePrediction!.mainText?.text || s.placePrediction!.text.text,
            sublabel: s.placePrediction!.secondaryText?.text || 'Google Places',
            isGoogle: true,
            prediction: s.placePrediction!,
          }));
        setGoogleSuggestions(mapped);
      } catch {
        // Latch failure silently and keep curated catalog results active
        if (!cancelled) setGoogleSuggestions([]);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, value]);

  const handleSelect = useCallback(
    async (item: UnifiedSuggestion) => {
      if (item.isGoogle && item.prediction) {
        try {
          const place = item.prediction.toPlace();
          await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
          const loc = place.location;
          const coords = loc ? { lat: loc.lat(), lng: loc.lng() } : undefined;
          const fullLabel = place.displayName || item.label;
          onChange(fullLabel, coords);
          sessionTokenRef.current = null;
          setOpen(false);
          return;
        } catch {
          onChange(item.label);
          setOpen(false);
          return;
        }
      }
      onChange(item.label, item.lat !== undefined && item.lng !== undefined ? { lat: item.lat, lng: item.lng } : undefined);
      setOpen(false);
    },
    [onChange]
  );

  // Merge Google suggestions + curated India/Global catalog without duplicates
  const seen = new Set<string>();
  const combined: UnifiedSuggestion[] = [];
  for (const item of [...catalogMatches, ...googleSuggestions]) {
    const norm = item.label.toLowerCase();
    if (!seen.has(norm)) {
      seen.add(norm);
      combined.push(item);
    }
  }

  return (
    <div ref={wrapperRef} className="relative w-full">
      <input
        id={id}
        type="text"
        aria-label={ariaLabel}
        autoComplete="off"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        placeholder={placeholder}
        className={`w-full bg-transparent text-sm font-medium focus:outline-none ${className}`}
      />

      {open && combined.length > 0 && (
        <ul
          role="listbox"
          aria-label="Destination suggestions"
          className="absolute left-0 top-full z-50 mt-3 max-h-72 w-72 sm:w-80 overflow-y-auto rounded-2xl border border-white/15 bg-[#0D132E]/95 p-1.5 shadow-2xl backdrop-blur-xl"
        >
          {combined.slice(0, 8).map((item) => (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => void handleSelect(item)}
                className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#7138F5]/25 cursor-pointer"
              >
                {item.isGoogle ? (
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#B58AFF]" />
                ) : (
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9059FF]" />
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-white">{item.label}</div>
                  <div className="truncate text-xs text-slate-400">{item.sublabel}</div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
