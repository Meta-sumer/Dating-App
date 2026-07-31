const EARTH_RADIUS_KM = 6371;

const toRad = (deg: number) => (deg * Math.PI) / 180;

export interface LatLng {
  latitude: number;
  longitude: number;
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/**
 * Cheap square window used to narrow candidates in SQL before the exact
 * haversine filter runs in memory. Always slightly larger than the true circle,
 * so it never drops a valid candidate.
 *
 * Longitude degrees shrink towards the poles, hence the cos(lat) correction. The
 * clamp guards against a division by ~0 near the poles.
 */
export function boundingBox(center: LatLng, radiusKm: number) {
  const latDelta = radiusKm / 111.32;
  const cosLat = Math.max(Math.cos(toRad(center.latitude)), 0.01);
  const lngDelta = radiusKm / (111.32 * cosLat);

  return {
    minLat: center.latitude - latDelta,
    maxLat: center.latitude + latDelta,
    minLng: Math.max(center.longitude - lngDelta, -180),
    maxLng: Math.min(center.longitude + lngDelta, 180),
  };
}
