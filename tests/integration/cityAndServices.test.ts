import { beforeEach, describe, expect, it } from 'vitest';
import { getAllCities, getCityById } from '../../src/data/cities';
import { computeRoute, searchLocations } from '../../src/services/api/osmService';
import {
  fetchSavedLocations,
  persistSavedLocation,
  removeSavedLocation,
  signInWithEmail,
  signOutUser,
} from '../../src/services/supabase/client';

describe('Multi-City Registry, Search & Routing Integration', () => {
  it('loads all three built-in cities with landmarks, roads, and interiors', () => {
    const cities = getAllCities();
    expect(cities.length).toBeGreaterThanOrEqual(3);

    for (const city of cities) {
      expect(city.roads.length).toBeGreaterThan(0);
      expect(city.landmarks.length).toBeGreaterThan(0);
      expect(city.pois.length).toBeGreaterThan(0);
      expect(Object.keys(city.interiors).length).toBeGreaterThan(0);
    }
  });

  it('finds landmarks and streets from local directory search', async () => {
    const sf = getCityById('san-francisco');
    const results = await searchLocations('Ferry', sf, false);
    expect(results.some((r) => r.label.includes('Ferry Building'))).toBe(true);

    const streetResults = await searchLocations('Market', sf, false);
    expect(streetResults.some((r) => r.label.includes('Market Street'))).toBe(true);
  });

  it('computes a valid local street-network route fallback when offline', async () => {
    const sf = getCityById('san-francisco');
    const route = await computeRoute(
      sf.origin,
      { lat: 37.7897, lng: -122.3969 },
      'Salesforce Tower',
      'walk',
      sf,
    );

    expect(route.distanceMeters).toBeGreaterThan(400);
    expect(route.durationSeconds).toBeGreaterThan(60);
    expect(route.localPoints.length).toBeGreaterThanOrEqual(2);
    expect(route.steps.length).toBeGreaterThan(0);
  });
});

describe('Local Demonstration Authentication & Bookmark Persistence', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await signOutUser();
  });

  it('signs in via Local Demonstration Mode and persists bookmarks', async () => {
    const auth = await signInWithEmail('architect@example.com', 'securepass123');
    expect(auth.error).toBeNull();
    expect(auth.user?.email).toBe('architect@example.com');
    expect(auth.user?.mode).toBe('local_demo');

    const saved = await persistSavedLocation({
      cityId: 'san-francisco',
      poiId: 'poi-ferry-building',
      name: 'San Francisco Ferry Building',
      category: 'landmark',
      coord: { lat: 37.7955, lng: -122.3937 },
    });

    const list = await fetchSavedLocations();
    expect(list.some((item) => item.id === saved.id)).toBe(true);

    await removeSavedLocation(saved.id);
    const afterDelete = await fetchSavedLocations();
    expect(afterDelete.some((item) => item.id === saved.id)).toBe(false);
  });

  it('rejects invalid email or short passwords cleanly', async () => {
    const badEmail = await signInWithEmail('not-an-email', 'password123');
    expect(badEmail.error).toBeTruthy();

    const shortPw = await signInWithEmail('valid@example.com', '123');
    expect(shortPw.error).toBeTruthy();
  });
});
