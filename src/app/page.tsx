'use client';

import { useEffect, useMemo, useState } from 'react';
import { Map } from '@/components/map';
import { LocationList } from '@/components/location-list';
import { LocationData } from '@/lib/google-sheets';
import { clusterLocations } from '@/lib/location-clusters';
import { MapPin } from 'lucide-react';

function formatSignalTime(timestamp?: string) {
  if (!timestamp) return 'No signal yet';

  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown';

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function getUniqueStopPlaceCount(stops: ReturnType<typeof clusterLocations>) {
  return new Set(
    stops
      .map((stop) => stop.address)
      .filter(Boolean)
  ).size;
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/90 p-4 shadow-[0_18px_36px_rgb(45_27_24/0.08)]">
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.7fr)]">
      <div className="h-[560px] animate-pulse rounded-lg border border-border/60 bg-card/80 p-4 shadow-[0_18px_36px_rgb(45_27_24/0.08)]">
        <div className="mb-4 h-6 w-44 rounded-full bg-muted" />
        <div className="h-[calc(100%-2.5rem)] rounded-lg bg-muted" />
      </div>
      <div className="h-[560px] animate-pulse rounded-lg border border-border/60 bg-card/80 p-5 shadow-[0_18px_36px_rgb(45_27_24/0.08)]">
        <div className="mb-6 h-6 w-36 rounded-full bg-muted" />
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-20 rounded-2xl bg-muted" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [locations, setLocations] = useState<LocationData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);

  const fetchLocations = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/locations');
      if (!response.ok) {
        throw new Error('Failed to fetch locations');
      }
      const data = await response.json();
      setLocations(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  const sortedLocations = useMemo(
    () =>
      [...locations].sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      ),
    [locations]
  );
  const stops = useMemo(() => clusterLocations(locations), [locations]);
  const sortedStops = useMemo(
    () =>
      [...stops].sort(
        (a, b) => new Date(a.startTimestamp).getTime() - new Date(b.startTimestamp).getTime()
      ),
    [stops]
  );
  const latestLocation = sortedLocations.at(-1);
  const latestStop = sortedStops.at(-1);
  const uniquePlaceCount = getUniqueStopPlaceCount(stops);
  const isInitialLoading = loading && locations.length === 0;

  return (
    <main className="min-h-screen overflow-hidden">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <header className="relative overflow-hidden rounded-lg border border-border/60 bg-card/90 p-5 shadow-[0_24px_60px_rgb(45_27_24/0.08)] sm:p-7 lg:p-8">
          <div className="absolute -right-24 -top-24 size-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute -bottom-32 left-8 size-80 rounded-full bg-secondary/15 blur-3xl" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex size-12 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-[0_12px_26px_rgb(152_65_39/0.18)]">
                  <MapPin className="size-6" />
                </div>
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
                    Travel Journal
                  </h1>
                </div>
              </div>
            </div>
          </div>

          <div className="relative mt-8 grid gap-3 sm:grid-cols-3">
            <StatCard
              label="Journal stops"
              value={stops.length.toLocaleString()}
              hint={`${locations.length.toLocaleString()} raw location${locations.length !== 1 ? 's' : ''}`}
            />
            <StatCard
              label="Last signal"
              value={formatSignalTime(latestLocation?.timestamp)}
              hint={latestStop?.address || 'Awaiting location data'}
            />
            <StatCard
              label="Places visited"
              value={uniquePlaceCount.toLocaleString()}
              hint="Unique city and state labels"
            />
          </div>
        </header>

        {error && (
          <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-5 shadow-sm">
            <p className="font-medium text-destructive">Could not refresh locations: {error}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Check your Google service account credentials and Sheet ID in the local environment.
            </p>
          </div>
        )}

        {isInitialLoading ? (
          <DashboardSkeleton />
        ) : (
          <section className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.7fr)]">
            <div className="min-w-0 rounded-lg border border-border/60 bg-card/90 p-3 shadow-[0_24px_60px_rgb(45_27_24/0.08)]">
              <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-3 pt-2">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                    Road map
                  </p>
                  <h2 className="text-xl font-semibold tracking-tight">Route overview</h2>
                </div>
                <div className="rounded-md border border-border/70 bg-muted px-3 py-1 font-mono text-xs font-medium text-muted-foreground">
                  {stops.length > 1 ? `${stops.length - 1} route segments` : 'No route yet'}
                </div>
              </div>
              <Map stops={stops} selectedStopId={selectedStopId} />
            </div>

            <LocationList
              stops={stops}
              rawLocationCount={locations.length}
              selectedStopId={selectedStopId}
              onSelectStop={setSelectedStopId}
            />
          </section>
        )}
      </div>
    </main>
  );
}
