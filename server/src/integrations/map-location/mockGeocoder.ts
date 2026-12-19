import crypto from 'crypto';
import type { GeocoderAdapter, GeocodeRequest, GeocodeResult } from './geocoder.interface';

const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  hyderabad: { lat: 17.385, lng: 78.4867 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  pune: { lat: 18.5204, lng: 73.8567 },
  delhi: { lat: 28.6139, lng: 77.209 },
  'new delhi': { lat: 28.6139, lng: 77.209 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  noida: { lat: 28.5355, lng: 77.391 },
  gurugram: { lat: 28.4595, lng: 77.0266 },
  gurgaon: { lat: 28.4595, lng: 77.0266 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 }
};

export class MockGeocoder implements GeocoderAdapter {
  async geocode(input: GeocodeRequest): Promise<GeocodeResult> {
    const cityKey = input.city?.trim().toLowerCase() ?? '';
    const base =
      CITY_COORDINATES[cityKey] ??
      Object.entries(CITY_COORDINATES).find(([k]) =>
        input.address.toLowerCase().includes(k)
      )?.[1] ??
      { lat: 20.5937, lng: 78.9629 }; // India centroid fallback

    // Small deterministic offset based on address hash so distinct addresses vary slightly
    const hash = crypto.createHash('sha256').update(input.address.trim().toLowerCase()).digest();
    const latOffset = ((hash[0] - 128) / 128) * 0.03;
    const lngOffset = ((hash[1] - 128) / 128) * 0.03;

    const parts = [input.address.trim(), input.city?.trim(), input.state?.trim()].filter(Boolean);

    return {
      lat: Number((base.lat + latOffset).toFixed(6)),
      lng: Number((base.lng + lngOffset).toFixed(6)),
      formattedAddress: parts.join(', '),
      provider: 'mock'
    };
  }
}

export const geocoderAdapter: GeocoderAdapter = new MockGeocoder();
