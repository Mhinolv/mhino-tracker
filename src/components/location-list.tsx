'use client';

import { LocationData } from '@/lib/google-sheets';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CalendarDays, Clock3, MapPin, Navigation } from 'lucide-react';

interface LocationListProps {
  locations: LocationData[];
  selectedLocationId?: string | null;
  onSelectLocation?: (locationId: string) => void;
}

function formatDate(timestamp: string) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown date';

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function formatTime(timestamp: string) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown time';

  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function LocationList({
  locations,
  selectedLocationId,
  onSelectLocation,
}: LocationListProps) {
  if (locations.length === 0) {
    return (
      <Card className="overflow-hidden rounded-2xl border-white/10 bg-card/80 py-0 shadow-[0_20px_60px_rgb(0_240_255/0.05)] backdrop-blur-xl">
        <CardHeader className="px-6 py-6">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <MapPin className="size-6" />
          </div>
          <CardTitle className="text-xl tracking-tight">No locations yet</CardTitle>
          <CardDescription>
            Once your sheet has valid coordinates, the route timeline will appear here.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const timeline = [...locations]
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    .map((location, index) => ({ location, stopNumber: index + 1 }))
    .reverse();

  return (
    <Card className="overflow-hidden rounded-2xl border-white/10 bg-card/80 py-0 shadow-[0_20px_60px_rgb(0_240_255/0.05)] backdrop-blur-xl">
      <CardHeader className="border-b border-white/10 bg-muted/55 px-6 py-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary/70">
              Timeline
            </p>
            <CardTitle className="mt-1 text-xl tracking-tight">Location history</CardTitle>
            <CardDescription>
              {locations.length} location{locations.length !== 1 ? 's' : ''} recorded, newest first
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-0">
        <ol className="max-h-[620px] space-y-3 overflow-y-auto px-4 py-4">
          {timeline.map(({ location, stopNumber }, index) => (
            <li key={location.id} className="relative flex gap-3">
              {index !== timeline.length - 1 && (
                <span className="absolute left-[1.05rem] top-10 h-[calc(100%-1rem)] w-px bg-border" />
              )}

              <div
                className={`relative z-10 flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold shadow-sm ${
                  index === 0
                    ? 'border-primary bg-primary text-primary-foreground shadow-[0_0_20px_rgb(0_240_255/0.2)]'
                    : 'border-background bg-muted text-muted-foreground'
                }`}
              >
                {stopNumber}
              </div>

              <button
                type="button"
                onClick={() => onSelectLocation?.(location.id)}
                className={`group flex-1 rounded-xl border p-4 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-[0_20px_40px_rgb(0_240_255/0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 ${
                  selectedLocationId === location.id
                    ? 'border-primary/70 bg-primary/10'
                    : 'border-white/10 bg-card/75'
                }`}
                aria-pressed={selectedLocationId === location.id}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary/70">
                      <Navigation className="size-3.5" />
                      Stop {stopNumber}
                    </div>
                    <h3 className="font-semibold leading-snug">
                      {location.address || 'Unknown location'}
                    </h3>
                  </div>
                  {index === 0 && (
                    <span className="rounded-lg bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                      Latest
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-input px-2.5 py-1">
                    <CalendarDays className="size-3.5" />
                    {formatDate(location.timestamp)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-input px-2.5 py-1">
                    <Clock3 className="size-3.5" />
                    {formatTime(location.timestamp)}
                  </span>
                  <span className="rounded-lg bg-input px-2.5 py-1 font-mono">
                    {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                  </span>
                </div>

                {location.notes && (
                  <p className="mt-3 rounded-xl bg-muted/70 px-3 py-2 text-sm italic text-muted-foreground">
                    {location.notes}
                  </p>
                )}
              </button>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}