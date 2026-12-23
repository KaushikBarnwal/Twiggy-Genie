const EARTH_RADIUS_KM = 6371;
const MINUTES_PER_KM = 4;
const BASE_HANDOFF_MINUTES = 5;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function computeTravelMinutes(distanceKm: number): number {
  return BASE_HANDOFF_MINUTES + Math.ceil(Math.max(0, distanceKm) * MINUTES_PER_KM);
}

export function computeEtaMinutes(
  prepMinutes: number,
  userLat: number,
  userLng: number,
  restaurantLat: number,
  restaurantLng: number
): { distanceKm: number; travelMinutes: number; etaMinutes: number } {
  const rawDistance = haversineKm(userLat, userLng, restaurantLat, restaurantLng);
  const distanceKm = Math.round(rawDistance * 100) / 100;
  const travelMinutes = computeTravelMinutes(rawDistance);
  const etaMinutes = Math.max(1, prepMinutes) + travelMinutes;
  return { distanceKm, travelMinutes, etaMinutes };
}
