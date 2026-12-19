export interface GeocodeRequest {
  address: string;
  city?: string;
  state?: string;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  formattedAddress: string;
  provider: string;
}

/**
 * Provider-independent geocoding interface so the mock implementation can be
 * replaced with Google Maps, Mapbox, or OpenStreetMap Nominatim later.
 */
export interface GeocoderAdapter {
  geocode(input: GeocodeRequest): Promise<GeocodeResult>;
}
