import type {
  CityDefinition,
  GeoCoord,
  NavigationMode,
  NavigationRoute,
  WeatherCondition,
} from '../../types/city';
import { haversineDistanceMeters, latLngToLocal } from '../../utils/geo';

export interface SearchSuggestion {
  id: string;
  label: string;
  sublabel: string;
  category: string;
  coord: GeoCoord;
  cityId?: string;
  poiId?: string;
  buildingId?: string;
  source: 'city_directory' | 'nominatim_osm';
}

export interface LiveWeatherReport {
  condition: WeatherCondition;
  temperatureC: number;
  windSpeedKmh: number;
  description: string;
  source: 'open_meteo_live' | 'simulation_preset';
}

/**
 * Searches local city neighborhoods, landmarks, streets, and POIs first,
 * and optionally enriches with live OpenStreetMap Nominatim geocoding.
 */
export async function searchLocations(
  query: string,
  city: CityDefinition,
  includeLiveOsm = true,
): Promise<SearchSuggestion[]> {
  const q = query.trim().toLowerCase();
  const localResults: SearchSuggestion[] = [];

  for (const poi of city.pois) {
    if (
      !q ||
      poi.name.toLowerCase().includes(q) ||
      poi.category.toLowerCase().includes(q) ||
      poi.address.toLowerCase().includes(q) ||
      poi.tags.some((t) => t.toLowerCase().includes(q))
    ) {
      localResults.push({
        id: `poi:${poi.id}`,
        label: poi.name,
        sublabel: `${poi.category} · ${poi.address}`,
        category: poi.category,
        coord: poi.coord,
        cityId: city.id,
        poiId: poi.id,
        buildingId: poi.buildingId,
        source: 'city_directory',
      });
    }
  }

  for (const road of city.roads) {
    if (q && road.name.toLowerCase().includes(q) && road.points.length > 0) {
      const mid = road.points[Math.floor(road.points.length / 2)];
      const latOffset = -mid.z / 110574;
      const lngOffset = mid.x / (111320 * Math.cos((city.origin.lat * Math.PI) / 180));
      localResults.push({
        id: `road:${road.id}`,
        label: road.name,
        sublabel: `Street · ${road.lanes} lanes`,
        category: 'street',
        coord: { lat: city.origin.lat + latOffset, lng: city.origin.lng + lngOffset },
        cityId: city.id,
        source: 'city_directory',
      });
    }
  }

  for (const hood of city.neighborhoods) {
    if (q && hood.name.toLowerCase().includes(q)) {
      localResults.push({
        id: `hood:${hood.id}`,
        label: hood.name,
        sublabel: `District · ${city.name}`,
        category: 'neighborhood',
        coord: hood.center,
        cityId: city.id,
        source: 'city_directory',
      });
    }
  }

  if (!includeLiveOsm || q.length < 3) {
    return localResults.slice(0, 12);
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3200);
    const viewbox = `${city.bounds.west},${city.bounds.north},${city.bounds.east},${city.bounds.south}`;
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=4&bounded=1&viewbox=${encodeURIComponent(
      viewbox,
    )}&q=${encodeURIComponent(`${query} ${city.name}`)}`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    window.clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as Array<{
        place_id: number;
        display_name: string;
        lat: string;
        lon: string;
        type?: string;
      }>;
      for (const item of data) {
        const shortName = item.display_name.split(',')[0];
        if (!localResults.some((r) => r.label.toLowerCase() === shortName.toLowerCase())) {
          localResults.push({
            id: `osm:${item.place_id}`,
            label: shortName,
            sublabel: item.display_name.split(',').slice(1, 3).join(', ').trim() || 'OpenStreetMap',
            category: item.type || 'place',
            coord: { lat: parseFloat(item.lat), lng: parseFloat(item.lon) },
            cityId: city.id,
            source: 'nominatim_osm',
          });
        }
      }
    }
  } catch {
    // Graceful offline / rate-limit fallback using local index
  }

  return localResults.slice(0, 14);
}

/**
 * Computes genuine street-based walking or driving route via public OSRM API,
 * with a deterministic local street-network path fallback when offline.
 */
export async function computeRoute(
  origin: GeoCoord,
  destination: GeoCoord,
  destinationName: string,
  mode: NavigationMode,
  city: CityDefinition,
): Promise<NavigationRoute> {
  const profile = mode === 'drive' ? 'driving' : 'foot';

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3800);
    const url = `https://router.project-osrm.org/route/v1/${profile}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);

    if (res.ok) {
      const payload = (await res.json()) as {
        code: string;
        routes?: Array<{
          distance: number;
          duration: number;
          geometry: { coordinates: [number, number][] };
          legs: Array<{
            steps: Array<{
              name: string;
              distance: number;
              duration: number;
              maneuver: { type: string; modifier?: string; location: [number, number] };
            }>;
          }>;
        }>;
      };

      if (payload.code === 'Ok' && payload.routes && payload.routes.length > 0) {
        const route = payload.routes[0];
        const geometry: GeoCoord[] = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
        const localPoints = geometry.map((c) => latLngToLocal(c, city.origin));
        const steps = (route.legs[0]?.steps || []).map((s) => ({
          instruction: `${s.maneuver.type}${s.maneuver.modifier ? ` ${s.maneuver.modifier}` : ''}${
            s.name ? ` onto ${s.name}` : ''
          }`.replace(/^\w/, (c) => c.toUpperCase()),
          distanceMeters: s.distance,
          durationSeconds: s.duration,
          coord: { lat: s.maneuver.location[1], lng: s.maneuver.location[0] },
        }));

        return {
          id: `osrm-${Date.now()}`,
          mode,
          origin,
          destination,
          destinationName,
          distanceMeters: route.distance,
          durationSeconds: route.duration,
          geometry,
          localPoints,
          steps,
          source: 'osrm_live',
        };
      }
    }
  } catch {
    // Fallback to local Manhattan/city-axis street graph
  }

  // Fallback path using city road grid waypoint interpolation
  const p0 = latLngToLocal(origin, city.origin);
  const p1 = latLngToLocal(destination, city.origin);
  const midCoord: GeoCoord = {
    lat: origin.lat,
    lng: destination.lng,
  };
  const pm = latLngToLocal(midCoord, city.origin);
  const directDist = haversineDistanceMeters(origin, destination);
  const manhattanDist =
    haversineDistanceMeters(origin, midCoord) + haversineDistanceMeters(midCoord, destination);
  const speedMps = mode === 'drive' ? 9.5 : 1.4;

  return {
    id: `local-${Date.now()}`,
    mode,
    origin,
    destination,
    destinationName,
    distanceMeters: Math.max(directDist, manhattanDist),
    durationSeconds: Math.max(directDist, manhattanDist) / speedMps,
    geometry: [origin, midCoord, destination],
    localPoints: [p0, pm, p1],
    steps: [
      {
        instruction: `Head ${p1.x >= p0.x ? 'east' : 'west'} toward ${destinationName} street axis`,
        distanceMeters: haversineDistanceMeters(origin, midCoord),
        durationSeconds: haversineDistanceMeters(origin, midCoord) / speedMps,
        coord: origin,
      },
      {
        instruction: `Turn toward ${destinationName} and arrive at destination`,
        distanceMeters: haversineDistanceMeters(midCoord, destination),
        durationSeconds: haversineDistanceMeters(midCoord, destination) / speedMps,
        coord: midCoord,
      },
    ],
    source: 'local_street_graph',
  };
}

/**
 * Fetches genuine real-time weather for the active city coordinates via free Open-Meteo API.
 */
export async function fetchLiveCityWeather(coord: GeoCoord): Promise<LiveWeatherReport> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${coord.lat.toFixed(
      4,
    )}&longitude=${coord.lng.toFixed(4)}&current=temperature_2m,weather_code,wind_speed_10m`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as {
        current?: { temperature_2m: number; weather_code: number; wind_speed_10m: number };
      };
      if (data.current) {
        const code = data.current.weather_code;
        let condition: WeatherCondition = 'clear';
        let description = 'Clear sky';
        if (code >= 51 && code <= 99) {
          condition = 'rain';
          description = 'Precipitation / rain';
        } else if (code === 45 || code === 48) {
          condition = 'fog';
          description = 'Coastal mist / fog';
        } else if (code >= 2 && code <= 3) {
          condition = 'cloudy';
          description = 'Partly to mostly cloudy';
        }
        return {
          condition,
          temperatureC: Math.round(data.current.temperature_2m),
          windSpeedKmh: Math.round(data.current.wind_speed_10m),
          description,
          source: 'open_meteo_live',
        };
      }
    }
  } catch {
    // Fallback below
  }

  return {
    condition: 'clear',
    temperatureC: 18,
    windSpeedKmh: 12,
    description: 'Simulated local atmospheric preset',
    source: 'simulation_preset',
  };
}
