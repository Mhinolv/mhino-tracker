'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { LocationData } from '@/lib/google-sheets';

// Dynamically import Leaflet to avoid SSR issues
const MapContainer = dynamic(
  () => import('react-leaflet').then((mod) => mod.MapContainer),
  { ssr: false }
);
const TileLayer = dynamic(
  () => import('react-leaflet').then((mod) => mod.TileLayer),
  { ssr: false }
);
const Marker = dynamic(
  () => import('react-leaflet').then((mod) => mod.Marker),
  { ssr: false }
);
const Popup = dynamic(
  () => import('react-leaflet').then((mod) => mod.Popup),
  { ssr: false }
);
const Polyline = dynamic(
  () => import('react-leaflet').then((mod) => mod.Polyline),
  { ssr: false }
);

interface MapProps {
  locations: LocationData[];
  selectedLocationId?: string | null;
}

// Routing component that fetches real road routes and displays them
function RoutingControl({ waypoints }: { waypoints: [number, number][] }) {
  const [routeCoordinates, setRouteCoordinates] = useState<[number, number][]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (waypoints.length < 2) {
      setRouteCoordinates([]);
      return;
    }

    setLoading(true);

    // Dynamically import the routing function to avoid SSR issues
    import('@/lib/routing').then(({ getRouteForWaypoints }) => {
      console.log('Fetching road route for waypoints:', waypoints.length, 'points');
      getRouteForWaypoints(waypoints)
        .then(roadRoute => {
          console.log('Road route received:', roadRoute.length, 'coordinate points');
          setRouteCoordinates(roadRoute);
        })
        .catch(error => {
          console.warn('Failed to get road route, falling back to straight lines:', error);
          setRouteCoordinates(waypoints);
        })
        .finally(() => {
          setLoading(false);
        });
    }).catch(error => {
      console.warn('Failed to load routing module:', error);
      setRouteCoordinates(waypoints);
      setLoading(false);
    });
  }, [waypoints]);

  if (loading && waypoints.length > 1) {
    return (
      <Polyline
        positions={waypoints}
        color="#466557"
        weight={3}
        opacity={0.45}
        dashArray="8 12"
      />
    );
  }

  if (routeCoordinates.length < 2) return null;

  return (
    <Polyline
      positions={routeCoordinates}
      color="#984127"
      weight={5}
      opacity={0.86}
    />
  );
}

export function Map({ locations, selectedLocationId }: MapProps) {
  const [isClient, setIsClient] = useState(false);
  const [leaflet, setLeaflet] = useState<typeof import('leaflet') | null>(null);

  useEffect(() => {
    setIsClient(true);
    
    // Fix Leaflet default marker icons
    if (typeof window !== 'undefined') {
      import('leaflet').then((L) => {
        delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
        L.Icon.Default.mergeOptions({
          iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
          iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
          shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
        });
        setLeaflet(L);
      });
    }
  }, []);

  // Sort locations by timestamp to get the most recent location for centering
  const locationsByRecent = useMemo(() => [...locations].sort((a, b) =>
    new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  ), [locations]);

  const sortedLocations = useMemo(() => [...locations].sort((a, b) =>
    new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  ), [locations]);

  const markerIcons = useMemo(() =>
    leaflet
      ? sortedLocations.map((_, index) =>
          leaflet.divIcon({
            className: `mhino-map-marker ${
              sortedLocations[index].id === selectedLocationId ? 'mhino-map-marker-selected' : ''
            }`,
            html: `<span>${index + 1}</span>`,
            iconSize: [34, 42],
            iconAnchor: [17, 40],
            popupAnchor: [0, -36],
          })
        )
      : [],
  [leaflet, selectedLocationId, sortedLocations]
  );

  if (!isClient) {
    return (
      <div className="flex h-[520px] w-full items-center justify-center rounded-lg bg-muted md:h-[620px]">
        <div className="rounded-md border border-border/70 bg-card/95 px-4 py-2 text-sm font-medium text-muted-foreground shadow-sm">
          Preparing map...
        </div>
      </div>
    );
  }

  const selectedLocation = sortedLocations.find((location) => location.id === selectedLocationId);

  // Center on the selected location when history is clicked, otherwise the most recent location.
  const centerSource = selectedLocation || locationsByRecent[0];
  const center: [number, number] = centerSource
    ? [centerSource.latitude, centerSource.longitude]
    : [40.7128, -74.0060]; // Default to NYC

  // Create route path coordinates
  const routePath = sortedLocations.map(location => [
    location.latitude,
    location.longitude
  ] as [number, number]);
  const focusedLocation = selectedLocation || locationsByRecent[0];

  return (
    <div className="relative h-[520px] w-full overflow-hidden rounded-lg bg-muted md:h-[620px]">
      <div className="pointer-events-none absolute left-4 top-4 z-[500] rounded-lg border border-border/70 bg-card/95 px-4 py-3 shadow-[0_18px_36px_rgb(45_27_24/0.12)]">
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-primary">
          {selectedLocation ? 'Selected stop' : 'Latest stop'}
        </p>
        <p className="mt-1 max-w-48 truncate text-sm font-semibold">
          {focusedLocation?.address || 'No location yet'}
        </p>
      </div>
      <MapContainer
        key={selectedLocationId ?? 'latest'}
        center={center}
        zoom={selectedLocation ? 12 : 10}
        className="w-full h-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        
        {/* Road-following route connecting points in chronological order */}
        {routePath.length > 1 && (
          <RoutingControl waypoints={routePath} />
        )}
        
        {sortedLocations.map((location, index) => (
          <Marker
            key={location.id}
            position={[location.latitude, location.longitude]}
            {...(markerIcons[index] ? { icon: markerIcons[index] } : {})}
          >
            <Popup>
              <div className="min-w-56 space-y-2">
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                  Stop #{index + 1}
                </p>
                <p className="text-base font-semibold">{location.address || 'Unknown location'}</p>
                <p className="text-sm text-muted-foreground">
                  {new Date(location.timestamp).toLocaleString()}
                </p>
                {location.notes && <p className="text-sm italic text-muted-foreground">{location.notes}</p>}
                <p className="rounded-lg bg-input px-2 py-1 font-mono text-xs text-muted-foreground">
                  {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}