import { LocationData } from '@/lib/google-sheets';

export const STAY_CLUSTER_RADIUS_METERS = 150;

export interface LocationStop {
  id: string;
  latitude: number;
  longitude: number;
  address?: string;
  notes?: string;
  timestamp: string;
  startTimestamp: string;
  endTimestamp: string;
  count: number;
  locations: LocationData[];
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

export function getDistanceMeters(a: LocationData, b: LocationData) {
  const earthRadiusMeters = 6371000;
  const latDelta = toRadians(b.latitude - a.latitude);
  const lngDelta = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const haversine =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(lngDelta / 2) ** 2;

  return 2 * earthRadiusMeters * Math.asin(Math.sqrt(haversine));
}

function canJoinStopCluster(
  location: LocationData,
  cluster: LocationData[],
  radiusMeters: number
) {
  return cluster.every((clusterLocation) =>
    getDistanceMeters(location, clusterLocation) <= radiusMeters
  );
}

function getMostRecentValue(
  cluster: LocationData[],
  field: 'address' | 'notes'
) {
  return [...cluster]
    .reverse()
    .map((location) => location[field])
    .find(Boolean);
}

function createStop(cluster: LocationData[]): LocationStop {
  const firstLocation = cluster[0];
  const lastLocation = cluster[cluster.length - 1];
  const latitude =
    cluster.reduce((total, location) => total + location.latitude, 0) / cluster.length;
  const longitude =
    cluster.reduce((total, location) => total + location.longitude, 0) / cluster.length;

  return {
    id:
      cluster.length === 1
        ? firstLocation.id
        : `${firstLocation.id}-${lastLocation.id}`,
    latitude,
    longitude,
    address: getMostRecentValue(cluster, 'address'),
    notes: getMostRecentValue(cluster, 'notes'),
    timestamp: lastLocation.timestamp,
    startTimestamp: firstLocation.timestamp,
    endTimestamp: lastLocation.timestamp,
    count: cluster.length,
    locations: cluster,
  };
}

export function clusterLocations(
  locations: LocationData[],
  radiusMeters = STAY_CLUSTER_RADIUS_METERS
) {
  const sortedLocations = [...locations].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const clusters: LocationData[][] = [];

  for (const location of sortedLocations) {
    const currentCluster = clusters.at(-1);

    if (
      !currentCluster ||
      !canJoinStopCluster(location, currentCluster, radiusMeters)
    ) {
      clusters.push([location]);
      continue;
    }

    currentCluster.push(location);
  }

  return clusters.map(createStop);
}
