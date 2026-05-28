'use client';

import { useEffect, useMemo, useState } from 'react';
import { Map } from '@/components/map';
import { LocationList } from '@/components/location-list';
import { LocationData } from '@/lib/google-sheets';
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

function getUniquePlaceCount(locations: LocationData[]) {
  return new Set(
    locations
      .map((location) => location.address)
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
    <div className="rounded-xl border border-white/10 bg-card/80 p-4 shadow-[0_20px_40px_rgb(0_240_255/0.04)] backdrop-blur-xl">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.7fr)]">
      <div className="h-[560px] animate-pulse rounded-2xl border border-white/10 bg-card/70 p-4 shadow-[0_20px_40px_rgb(0_240_255/0.04)]">
        <div className="mb-4 h-6 w-44 rounded-full bg-muted" />
        <div className="h-[calc(100%-2.5rem)] rounded-xl bg-muted" />
      </div>
      <div className="h-[560px] animate-pulse rounded-2xl border border-white/10 bg-card/70 p-5 shadow-[0_20px_40px_rgb(0_240_255/0.04)]">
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
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);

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
  const latestLocation = sortedLocations.at(-1);
  const uniquePlaceCount = getUniquePlaceCount(locations);
  const isInitialLoading = loading && locations.length === 0;

  return (
    <main className="min-h-screen overflow-hidden">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <header className="relative overflow-hidden rounded-2xl border border-white/10 bg-card/80 p-5 shadow-[0_20px_60px_rgb(0_240_255/0.06)] backdrop-blur-xl sm:p-7 lg:p-8">
          <div className="absolute -right-24 -top-24 size-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute -bottom-32 left-8 size-80 rounded-full bg-secondary/15 blur-3xl" />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[0_0_32px_rgb(0_240_255/0.22)]">
                  <MapPin className="size-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/70">
                    Live route journal
                  </p>
                  <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
                    MhinoTracker
                  </h1>
                </div>
              </div>
            </div>
          </div>

          <div className="relative mt-8 grid gap-3 sm:grid-cols-3">
            <StatCard
              label="Recorded stops"
              value={locations.length.toLocaleString()}
              hint="Pulled from Google Sheets"
            />
            <StatCard
              label="Last signal"
              value={formatSignalTime(latestLocation?.timestamp)}
              hint={latestLocation?.address || 'Awaiting location data'}
            />
            <StatCard
              label="Places visited"
              value={uniquePlaceCount.toLocaleString()}
              hint="Unique city and state labels"
            />
          </div>
        </header>

        {error && (
          <div className="rounded-2xl border border-destructive/25 bg-destructive/10 p-5 shadow-sm">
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
            <div className="min-w-0 rounded-2xl border border-white/10 bg-card/80 p-3 shadow-[0_20px_60px_rgb(0_240_255/0.05)] backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-3 pt-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary/70">
                    Road map
                  </p>
                  <h2 className="text-xl font-semibold tracking-tight">Route overview</h2>
                </div>
                <div className="rounded-lg border border-white/10 bg-background/70 px-3 py-1 text-xs font-medium text-muted-foreground">
                  {locations.length > 1 ? `${locations.length - 1} route segments` : 'No route yet'}
                </div>
              </div>
              <Map locations={locations} selectedLocationId={selectedLocationId} />
            </div>

            <LocationList
              locations={locations}
              selectedLocationId={selectedLocationId}
              onSelectLocation={setSelectedLocationId}
            />
          </section>
        )}
      </div>
    </main>
  );
}
