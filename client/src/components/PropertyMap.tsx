import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { MapPinOff } from 'lucide-react';
import { formatCompactPriceMarker, formatINR, getPropertyImage } from '@/lib/utils';
import type { PublicPropertySummary } from '@/types';

const INDIA_CENTER: [number, number] = [17.4401, 78.3489];

function FitBounds({ coords }: { coords: Array<[number, number]> }) {
  const map = useMap();

  useEffect(() => {
    if (coords.length === 0) return;
    if (coords.length === 1) {
      map.setView(coords[0], 14);
      return;
    }
    const bounds = L.latLngBounds(coords);
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 14 });
  }, [coords, map]);

  return null;
}

function createPriceIcon(label: string) {
  return L.divIcon({
    className: '',
    html: `<div class="haven-price-marker">${label}</div>`,
    iconSize: [72, 28],
    iconAnchor: [36, 14]
  });
}

export function PropertyMap({
  properties,
  heightClass = 'h-[520px]',
  selectedId,
  onSelect
}: {
  properties: PublicPropertySummary[];
  heightClass?: string;
  selectedId?: string;
  onSelect?: (property: PublicPropertySummary) => void;
}) {
  const mappable = properties.filter(
    (p) =>
      typeof p.lat === 'number' &&
      typeof p.lng === 'number' &&
      Number.isFinite(p.lat) &&
      Number.isFinite(p.lng)
  );

  if (mappable.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-border bg-sand/70 p-8 text-center ${heightClass}`}
      >
        <MapPinOff className="mb-3 h-10 w-10 text-gold" />
        <h4 className="font-display text-2xl font-semibold text-ink">
          Coordinates unavailable
        </h4>
        <p className="mt-1 max-w-sm text-sm text-ink-muted">
          None of the current listings include latitude/longitude coordinates yet. Switch to grid or list view to browse all details.
        </p>
      </div>
    );
  }

  const coords: Array<[number, number]> = mappable.map((p) => [p.lat as number, p.lng as number]);

  return (
    <div className={`overflow-hidden rounded-2xl border border-stone-border shadow-soft ${heightClass}`}>
      <MapContainer
        center={coords[0] ?? INDIA_CENTER}
        zoom={11}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds coords={coords} />

        {mappable.map((p) => (
          <Marker
            key={p.id}
            position={[p.lat as number, p.lng as number]}
            icon={createPriceIcon(
              selectedId === p.id
                ? `★ ${formatCompactPriceMarker(p.price)}`
                : formatCompactPriceMarker(p.price)
            )}
            eventHandlers={{
              click: () => onSelect?.(p)
            }}
          >
            <Popup>
              <div className="w-56 overflow-hidden">
                <img
                  src={getPropertyImage(p.primary_image_url)}
                  alt={p.title}
                  className="h-28 w-full object-cover"
                />
                <div className="p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                    {p.type}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-sm font-semibold text-ink">
                    {p.title}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {p.city ?? 'India'}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm font-bold text-ink">
                      {formatINR(p.price, true)}
                    </span>
                    <Link
                      to={`/properties/${p.id}`}
                      className="text-xs font-semibold text-gold hover:underline"
                    >
                      View →
                    </Link>
                  </div>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

export function SinglePropertyMap({
  lat,
  lng,
  title,
  address,
  price
}: {
  lat: number | null;
  lng: number | null;
  title: string;
  address: string;
  price: number | string;
}) {
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-stone-border bg-cream/60 p-6 text-center">
        <MapPinOff className="mb-2 h-8 w-8 text-gold" />
        <p className="font-medium text-ink">Exact map pin not provided</p>
        <p className="mt-1 text-xs text-ink-muted">{address}</p>
      </div>
    );
  }

  return (
    <div className="h-72 overflow-hidden rounded-2xl border border-stone-border shadow-soft">
      <MapContainer center={[lat, lng]} zoom={14} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[lat, lng]} icon={createPriceIcon(formatCompactPriceMarker(price))}>
          <Popup>
            <div className="p-3">
              <p className="text-sm font-semibold text-ink">{title}</p>
              <p className="mt-1 text-xs text-ink-muted">{address}</p>
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}
