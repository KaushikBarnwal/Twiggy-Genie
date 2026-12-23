export interface CityDefault {
  city: string;
  lat: number;
  lng: number;
  address: string;
}

const CITY_DEFAULTS: Record<string, CityDefault> = {
  bengaluru: {
    city: "Bengaluru",
    lat: 12.9716,
    lng: 77.5946,
    address: "Indiranagar, Bengaluru",
  },
  mumbai: {
    city: "Mumbai",
    lat: 19.076,
    lng: 72.8777,
    address: "Bandra West, Mumbai",
  },
  delhi: {
    city: "Delhi",
    lat: 28.6139,
    lng: 77.209,
    address: "Connaught Place, Delhi",
  },
  hyderabad: {
    city: "Hyderabad",
    lat: 17.385,
    lng: 78.4867,
    address: "Banjara Hills, Hyderabad",
  },
  pune: {
    city: "Pune",
    lat: 18.5204,
    lng: 73.8567,
    address: "Koregaon Park, Pune",
  },
  chennai: {
    city: "Chennai",
    lat: 13.0827,
    lng: 80.2707,
    address: "Adyar, Chennai",
  },
};

export function getCityDefault(city: string): CityDefault {
  const normalized = city.trim().toLowerCase();
  const match = CITY_DEFAULTS[normalized];
  if (match) return match;
  return {
    city: city.trim() || "Bengaluru",
    lat: 12.9716,
    lng: 77.5946,
    address: `Central ${city.trim() || "Bengaluru"}`,
  };
}

export const SUPPORTED_CITIES = Object.values(CITY_DEFAULTS).map((c) => c.city);
