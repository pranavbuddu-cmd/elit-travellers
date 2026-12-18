import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Compass,
  Layers,
  Navigation,
  MapPin,
  Hotel,
  Utensils,
  Camera,
  Radio,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { PlaceAutocompleteInput } from './PlaceAutocompleteInput';
import type { GeneratedTripPlan } from '../types';
import { PLACES_CATALOG } from '../utils/placesCatalog';

interface ExploreMapViewProps {
  activeTripPlan: GeneratedTripPlan | null;
  initialDestination?: string;
}

interface MapPoi {
  id: string;
  title: string;
  category: string;
  lat: number;
  lng: number;
  note: string;
}

interface LiveMemberPin {
  userId: string;
  name: string;
  lat: number;
  lng: number;
  updatedAt: string;
}

interface MapPolyline {
  setOptions: (opts: { strokeColor?: string; strokeOpacity?: number; strokeWeight?: number }) => void;
  setMap: (map: unknown) => void;
}

interface ComputedRoute {
  createPolylines: () => MapPolyline[];
  viewport?: unknown;
  distanceMeters?: number;
  durationMillis?: number;
}

interface PlaceSearchResult {
  displayName?: string;
  formattedAddress?: string;
  primaryTypeDisplayName?: string;
  location?: { lat: () => number; lng: () => number };
}

function RoutePathLayer({
  points,
  onRouteComputed,
}: {
  points: Array<{ lat: number; lng: number }>;
  onRouteComputed: (summary: string | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as unknown as {
    Route: {
      computeRoutes: (req: unknown) => Promise<{ routes?: ComputedRoute[] }>;
    };
  } | null;
  const polylinesRef = useRef<MapPolyline[]>([]);
  const lastKeyRef = useRef<string>('');
  const onRouteRef = useRef(onRouteComputed);
  onRouteRef.current = onRouteComputed;

  const firstLat = points[0]?.lat ?? 0;
  const firstLng = points[0]?.lng ?? 0;
  const lastLat = points[points.length - 1]?.lat ?? 0;
  const lastLng = points[points.length - 1]?.lng ?? 0;
  const hasRoute = points.length >= 2 && (firstLat !== lastLat || firstLng !== lastLng);
  const routeKey = hasRoute ? `${firstLat},${firstLng}->${lastLat},${lastLng}` : '';

  useEffect(() => {
    if (!map || !routesLib || !routeKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      onRouteRef.current(null);
      return;
    }
    if (lastKeyRef.current === routeKey) return;
    lastKeyRef.current = routeKey;
    let cancelled = false;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    routesLib.Route.computeRoutes({
      origin: { lat: firstLat, lng: firstLng },
      destination: { lat: lastLat, lng: lastLng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
    })
      .then(({ routes }: { routes?: ComputedRoute[] }) => {
        if (cancelled || !routes || routes.length === 0) return;
        const route = routes[0];
        const created = route.createPolylines();
        created.forEach((poly: MapPolyline) => {
          poly.setOptions({
            strokeColor: '#B58AFF',
            strokeOpacity: 0.95,
            strokeWeight: 5,
          });
          poly.setMap(map);
        });
        polylinesRef.current = created;
        if (route.viewport) {
          (map as unknown as { fitBounds: (bounds: unknown) => void }).fitBounds(route.viewport);
        }
        const km = route.distanceMeters ? (route.distanceMeters / 1000).toFixed(1) : '?';
        const mins = route.durationMillis ? Math.round(route.durationMillis / 60000) : '?';
        onRouteRef.current(`${km} km · ~${mins} min drive`);
      })
      .catch(() => {
        if (!cancelled) onRouteRef.current(null);
      });

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, routeKey, firstLat, firstLng, lastLat, lastLng]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

export function ExploreMapView({ activeTripPlan, initialDestination }: ExploreMapViewProps) {
  const defaultPlace =
    PLACES_CATALOG.find(
      (p) =>
        initialDestination &&
        p.name.toLowerCase().includes(initialDestination.toLowerCase())
    ) || PLACES_CATALOG.find((p) => p.id === 'goa')!;

  const [searchQuery, setSearchQuery] = useState(initialDestination || defaultPlace.name);
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: defaultPlace.lat,
    lng: defaultPlace.lng,
  });
  const [zoom, setZoom] = useState(12);
  const [mapType, setMapType] = useState<'hybrid' | 'satellite' | 'terrain' | 'roadmap'>('hybrid');
  const [tilt, setTilt] = useState<number>(0);
  const [pois, setPois] = useState<MapPoi[]>([]);
  const [selectedPoi, setSelectedPoi] = useState<MapPoi | null>(null);
  const [routeSummary, setRouteSummary] = useState<string | null>(null);
  const [placesLoading, setPlacesLoading] = useState(false);

  // Live Group GPS Sharing via WebSocket
  const [sharingGps, setSharingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [liveMembers, setLiveMembers] = useState<Record<string, LiveMemberPin>>({});
  const watchIdRef = useRef<number | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const placesLib = useMapsLibrary('places') as unknown as {
    Place: {
      searchByText: (req: unknown) => Promise<{ places: PlaceSearchResult[] }>;
    };
  } | null;

  // Seed POIs from active itinerary if available
  useEffect(() => {
    if (activeTripPlan?.days?.length) {
      const itineraryPois: MapPoi[] = [];
      for (const day of activeTripPlan.days) {
        for (const stop of day.stops || []) {
          if (typeof stop.lat === 'number' && typeof stop.lng === 'number') {
            itineraryPois.push({
              id: `day-${day.day}-${stop.title}`,
              title: `Day ${day.day}: ${stop.title}`,
              category: stop.category,
              lat: stop.lat,
              lng: stop.lng,
              note: stop.note,
            });
          }
        }
      }
      if (itineraryPois.length > 0) {
        setPois(itineraryPois);
        setCenter({ lat: itineraryPois[0].lat, lng: itineraryPois[0].lng });
        return;
      }
    }
    setPois([
      {
        id: defaultPlace.id,
        title: defaultPlace.name,
        category: defaultPlace.category,
        lat: defaultPlace.lat,
        lng: defaultPlace.lng,
        note: `Top highlights: ${defaultPlace.highlights.join(', ')}`,
      },
    ]);
  }, [activeTripPlan, defaultPlace.id, defaultPlace.name, defaultPlace.category, defaultPlace.lat, defaultPlace.lng, defaultPlace.highlights]);

  // Connect WebSocket for live group GPS updates
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'group:join', groupId: 'grp-goa-squad' }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as {
          type: string;
          group?: { liveLocations?: Record<string, LiveMemberPin> };
          location?: LiveMemberPin;
          userId?: string;
        };
        if (msg.type === 'group:sync' && msg.group?.liveLocations) {
          setLiveMembers(msg.group.liveLocations);
        } else if (msg.type === 'location:update' && msg.location) {
          setLiveMembers((prev) => ({ ...prev, [msg.location!.userId]: msg.location! }));
        } else if (msg.type === 'location:stop' && msg.userId) {
          setLiveMembers((prev) => {
            const next = { ...prev };
            delete next[msg.userId!];
            return next;
          });
        }
      } catch {
        // Ignore malformed WS payloads
      }
    };

    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      ws.close();
    };
  }, []);

  const searchNearbyCategory = useCallback(
    async (category: 'hotels' | 'tourist attractions' | 'restaurants') => {
      if (!placesLib) return;
      setPlacesLoading(true);
      try {
        const { places } = await placesLib.Place.searchByText({
          textQuery: `${category} in ${searchQuery || 'Goa'}`,
          fields: ['displayName', 'location', 'formattedAddress', 'primaryTypeDisplayName'],
          maxResultCount: 6,
        });
        const mapped: MapPoi[] = places
          .filter((p: PlaceSearchResult) => Boolean(p.location))
          .map((p: PlaceSearchResult, idx: number) => ({
            id: `place-${category}-${idx}`,
            title: p.displayName || category,
            category: p.primaryTypeDisplayName || category,
            lat: p.location!.lat(),
            lng: p.location!.lng(),
            note: p.formattedAddress || '',
          }));
        if (mapped.length > 0) {
          setPois(mapped);
          setCenter({ lat: mapped[0].lat, lng: mapped[0].lng });
          setZoom(13);
        }
      } catch {
        // Graceful fallback without retry loop
      } finally {
        setPlacesLoading(false);
      }
    },
    [placesLib, searchQuery]
  );

  const toggleLiveGps = () => {
    if (sharingGps) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      wsRef.current?.send(
        JSON.stringify({
          type: 'location:stop',
          groupId: 'grp-goa-squad',
          senderId: 'me-live',
        })
      );
      setSharingGps(false);
      return;
    }

    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }

    setGpsError(null);
    setSharingGps(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCenter({ lat, lng });
        setZoom(14);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'location:update',
              groupId: 'grp-goa-squad',
              senderId: 'me-live',
              senderName: 'You (Live GPS)',
              lat,
              lng,
            })
          );
        }
      },
      (err) => {
        setGpsError(err.message || 'Location permission denied.');
        setSharingGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 10000 }
    );
  };

  return (
    <div className="mx-auto max-w-[1340px] px-5 py-8 md:px-10 text-white space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold flex items-center gap-2.5">
            <Compass className="h-7 w-7 text-[#B58AFF]" />
            <span>Interactive Google Satellite Map & Live Tracking</span>
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Explore destinations in Hybrid Satellite, Terrain, and 45° 3D Tilt views with route
            directions and group GPS sharing.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleLiveGps}
          className={`flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
            sharingGps
              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              : 'border border-white/15 bg-white/5 text-white hover:bg-white/10'
          }`}
        >
          <Radio className="h-4 w-4" />
          <span>{sharingGps ? 'Stop Sharing Live GPS' : 'Share Live GPS with Group'}</span>
        </button>
      </div>

      {gpsError && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-100">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
          <span>{gpsError}</span>
        </div>
      )}

      {/* Map Toolbar */}
      <div className="grid gap-3 rounded-3xl border border-white/15 bg-[#0D132E]/90 p-4 lg:grid-cols-[1fr_auto_auto] items-center">
        <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-2">
          <MapPin className="h-4 w-4 shrink-0 text-[#B58AFF]" />
          <PlaceAutocompleteInput
            value={searchQuery}
            onChange={(val, coords) => {
              setSearchQuery(val);
              if (coords) {
                setCenter(coords);
                setZoom(13);
                setPois((prev) => [
                  {
                    id: `search-${Date.now()}`,
                    title: val,
                    category: 'Selected Destination',
                    lat: coords.lat,
                    lng: coords.lng,
                    note: 'Searched location',
                  },
                  ...prev.slice(0, 6),
                ]);
              }
            }}
            placeholder="Search any city, beach, fort, hotel, or landmark..."
            ariaLabel="Search place on Google Map"
            className="text-white placeholder:text-slate-400"
          />
        </div>

        {/* Places Category Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void searchNearbyCategory('hotels')}
            disabled={placesLoading}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium hover:bg-white/10 cursor-pointer"
          >
            <Hotel className="h-3.5 w-3.5 text-[#B58AFF]" />
            <span>Hotels</span>
          </button>
          <button
            type="button"
            onClick={() => void searchNearbyCategory('tourist attractions')}
            disabled={placesLoading}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium hover:bg-white/10 cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5 text-[#B58AFF]" />
            <span>Attractions</span>
          </button>
          <button
            type="button"
            onClick={() => void searchNearbyCategory('restaurants')}
            disabled={placesLoading}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium hover:bg-white/10 cursor-pointer"
          >
            <Utensils className="h-3.5 w-3.5 text-[#B58AFF]" />
            <span>Restaurants</span>
          </button>
          {placesLoading && <Loader2 className="h-4 w-4 animate-spin text-[#B58AFF]" />}
        </div>

        {/* Satellite / Map Layer Controls */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-white/5 p-1 border border-white/10">
          <Layers className="ml-2 h-3.5 w-3.5 text-[#B58AFF]" />
          {(['hybrid', 'satellite', 'terrain', 'roadmap'] as const).map((layer) => (
            <button
              key={layer}
              type="button"
              onClick={() => setMapType(layer)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                mapType === layer ? 'bg-[#7138F5] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              {layer}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setTilt((t) => (t === 45 ? 0 : 45))}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tilt === 45 ? 'bg-sky-500/25 text-sky-200' : 'text-slate-300'
            }`}
          >
            45° Tilt
          </button>
        </div>
      </div>

      {/* Map + Itinerary Pins Sidebar */}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="relative h-[520px] w-full overflow-hidden rounded-3xl border border-white/15 bg-[#080D20] shadow-2xl">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            center={center}
            zoom={zoom}
            tilt={tilt}
            mapTypeId={mapType}
            gestureHandling="greedy"
            onCameraChanged={(ev) => {
              setCenter(ev.detail.center);
              setZoom(ev.detail.zoom);
            }}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <RoutePathLayer
              points={pois.map((p) => ({ lat: p.lat, lng: p.lng }))}
              onRouteComputed={setRouteSummary}
            />

            {pois.map((poi) => (
              <AdvancedMarker
                key={poi.id}
                position={{ lat: poi.lat, lng: poi.lng }}
                onClick={() => setSelectedPoi(poi)}
              >
                <Pin background="#7138F5" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
              </AdvancedMarker>
            ))}

            {Object.values(liveMembers).map((member) => (
              <AdvancedMarker
                key={member.userId}
                position={{ lat: member.lat, lng: member.lng }}
              >
                <div className="rounded-full border-2 border-white bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 shadow-lg">
                  {member.name}
                </div>
              </AdvancedMarker>
            ))}

            {selectedPoi && (
              <InfoWindow
                position={{ lat: selectedPoi.lat, lng: selectedPoi.lng }}
                onCloseClick={() => setSelectedPoi(null)}
              >
                <div className="p-1 text-slate-900 max-w-[220px]">
                  <div className="font-bold text-sm">{selectedPoi.title}</div>
                  <div className="text-xs text-purple-700 font-medium">{selectedPoi.category}</div>
                  <div className="text-xs text-slate-600 mt-1">{selectedPoi.note}</div>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>

          {routeSummary && (
            <div className="absolute left-4 bottom-4 rounded-xl border border-white/20 bg-[#080D20]/90 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md shadow-lg flex items-center gap-2">
              <Navigation className="h-3.5 w-3.5 text-[#B58AFF]" />
              <span>Route: {routeSummary}</span>
            </div>
          )}
        </div>

        {/* Right List: Pinned Stops & Live Group Members */}
        <div className="rounded-3xl border border-white/15 bg-[#0D132E]/90 p-5 flex flex-col gap-4 max-h-[520px] overflow-y-auto">
          <div>
            <h2 className="font-display text-base font-bold">Pinned Trip Locations</h2>
            <p className="text-xs text-slate-400">
              Click any pin to focus the satellite camera.
            </p>
          </div>

          <div className="space-y-2.5">
            {pois.map((poi) => (
              <button
                key={poi.id}
                type="button"
                onClick={() => {
                  setCenter({ lat: poi.lat, lng: poi.lng });
                  setZoom(15);
                  setSelectedPoi(poi);
                }}
                className="w-full rounded-2xl border border-white/10 bg-white/5 p-3 text-left hover:border-[#B58AFF]/45 hover:bg-[#7138F5]/15 cursor-pointer"
              >
                <div className="text-sm font-semibold text-white">{poi.title}</div>
                <div className="text-xs text-[#B58AFF] mt-0.5">{poi.category}</div>
                {poi.note && <p className="mt-1 text-xs text-slate-400 line-clamp-2">{poi.note}</p>}
              </button>
            ))}
          </div>

          <div className="border-t border-white/10 pt-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Live Group GPS Sharing
            </h3>
            {Object.values(liveMembers).length === 0 ? (
              <p className="text-xs text-slate-400">
                No group members are sharing live GPS right now. Toggle &ldquo;Share Live GPS&rdquo;
                above to broadcast your coordinates via WebSockets.
              </p>
            ) : (
              <div className="space-y-2">
                {Object.values(liveMembers).map((m) => (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-emerald-200">{m.name}</span>
                    <span className="font-mono-nums text-emerald-300">
                      {m.lat.toFixed(3)}, {m.lng.toFixed(3)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
