'use client';

import { LocationData } from '@/lib/google-sheets';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface LocationListProps {
  locations: LocationData[];
}

export function LocationList({ locations }: LocationListProps) {
  if (locations.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Location History</CardTitle>
          <CardDescription>No locations found</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Location History</CardTitle>
        <CardDescription>
          {locations.length} location{locations.length !== 1 ? 's' : ''} recorded
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4 max-h-[500px] overflow-y-auto">
          {locations.map((location, index) => (
            <div
              key={location.id}
              className="flex gap-3 items-start"
            >
              <span className="text-sm font-semibold text-muted-foreground mt-4">
                #{index + 1}
              </span>
              <div className="border rounded-lg p-4 space-y-2 flex-1">
                <div className="flex justify-between items-start">
                  <h3 className="font-medium">
                    {location.address || 'Unknown Address'}
                  </h3>
                  <span className="text-sm text-muted-foreground">
                    {new Date(location.timestamp).toLocaleDateString()}
                  </span>
                </div>
                {location.notes && (
                  <p className="text-sm text-muted-foreground italic">
                    {location.notes}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}