-- ============================================================================
-- Virtual City Explorer - Supabase PostgreSQL + PostGIS Schema & RLS Policies
-- ============================================================================
-- Run this script in your Supabase SQL Editor or via `supabase db push`.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- 1. User Profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'City Explorer',
  avatar_url TEXT,
  preferred_quality TEXT NOT NULL DEFAULT 'balanced' CHECK (preferred_quality IN ('high', 'balanced', 'performance')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Cities Registry (with PostGIS geography centroid & boundary polygon)
CREATE TABLE IF NOT EXISTS public.cities (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  region TEXT NOT NULL,
  description TEXT NOT NULL,
  origin_lat DOUBLE PRECISION NOT NULL,
  origin_lng DOUBLE PRECISION NOT NULL,
  location GEOGRAPHY(POINT, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(origin_lng, origin_lat), 4326)::geography
  ) STORED,
  thumbnail_url TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Neighborhoods
CREATE TABLE IF NOT EXISTS public.neighborhoods (
  id TEXT PRIMARY KEY,
  city_id TEXT NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  center_lat DOUBLE PRECISION NOT NULL,
  center_lng DOUBLE PRECISION NOT NULL,
  radius_meters INTEGER NOT NULL DEFAULT 350,
  architectural_identity TEXT[] NOT NULL DEFAULT '{}'
);

-- 4. Landmarks & Points of Interest (spatial indexed)
CREATE TABLE IF NOT EXISTS public.points_of_interest (
  id TEXT PRIMARY KEY,
  city_id TEXT NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  geom GEOGRAPHY(POINT, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
  ) STORED,
  summary TEXT NOT NULL,
  details TEXT,
  address TEXT,
  height_meters DOUBLE PRECISION,
  year_built INTEGER,
  architect TEXT,
  has_interior BOOLEAN NOT NULL DEFAULT FALSE,
  interior_id TEXT,
  data_origin TEXT NOT NULL DEFAULT 'verified_real_world',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_poi_geom ON public.points_of_interest USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_poi_city ON public.points_of_interest (city_id);

-- 5. User Favorite Cities
CREATE TABLE IF NOT EXISTS public.favorite_cities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  city_id TEXT NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, city_id)
);

-- 6. User Saved Locations / Bookmarks
CREATE TABLE IF NOT EXISTS public.saved_locations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  city_id TEXT NOT NULL,
  poi_id TEXT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'landmark',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_locations_user ON public.saved_locations (user_id, created_at DESC);

-- 7. Exploration History
CREATE TABLE IF NOT EXISTS public.exploration_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  city_id TEXT NOT NULL,
  location_name TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. User Collections & 3D Asset References (metadata only, large GLB/KTX2 live in Storage)
CREATE TABLE IF NOT EXISTS public.uploaded_assets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  city_id TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  asset_type TEXT NOT NULL CHECK (asset_type IN ('glb', 'gltf', 'ktx2', 'webp', 'image')),
  file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 52428800),
  license TEXT NOT NULL DEFAULT 'CC-BY-4.0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.neighborhoods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_of_interest ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorite_cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exploration_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_assets ENABLE ROW LEVEL SECURITY;

-- Public read access for published geographical catalog
CREATE POLICY "Public read published cities" ON public.cities
  FOR SELECT USING (is_published = TRUE);

CREATE POLICY "Public read neighborhoods" ON public.neighborhoods
  FOR SELECT USING (TRUE);

CREATE POLICY "Public read POIs" ON public.points_of_interest
  FOR SELECT USING (TRUE);

-- Strict user-scoped access for private account data
CREATE POLICY "Users manage own profile" ON public.profiles
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "Users manage own favorite cities" ON public.favorite_cities
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own saved locations" ON public.saved_locations
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own exploration history" ON public.exploration_history
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage own uploaded assets" ON public.uploaded_assets
  FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

-- ============================================================================
-- POSTGIS SPATIAL QUERY HELPER
-- ============================================================================
CREATE OR REPLACE FUNCTION public.find_nearby_pois(
  target_lat DOUBLE PRECISION,
  target_lng DOUBLE PRECISION,
  radius_meters DOUBLE PRECISION DEFAULT 1500
)
RETURNS TABLE (
  id TEXT,
  city_id TEXT,
  name TEXT,
  category TEXT,
  distance_meters DOUBLE PRECISION
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    p.id,
    p.city_id,
    p.name,
    p.category,
    ST_Distance(
      p.geom,
      ST_SetSRID(ST_MakePoint(target_lng, target_lat), 4326)::geography
    ) AS distance_meters
  FROM public.points_of_interest p
  WHERE ST_DWithin(
    p.geom,
    ST_SetSRID(ST_MakePoint(target_lng, target_lat), 4326)::geography,
    radius_meters
  )
  ORDER BY distance_meters ASC;
$$;
