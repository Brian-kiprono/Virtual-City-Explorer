# Virtual City Explorer

A photorealistic, geographically anchored, interactive 3D city exploration platform built with **Three.js**, **React Three Fiber**, **MapLibre GL**, **TypeScript**, **Express**, and **Supabase (PostgreSQL + PostGIS)**.

---

## 1. Project Description

Virtual City Explorer transforms real-world WGS84 city coordinates, street alignments, elevation terrain, waterfronts, and architectural landmarks into an explorable browser-based 3D digital twin. Visitors can walk or drive through streets, switch across five smooth camera modes, step inside curated landmark interiors, inspect architectural metadata, toggle time of day and live weather, listen to procedural ambient soundscapes, and navigate via an integrated MapLibre GL geographical map.

---

## 2. Vision & Objectives

- **Geographical Grounding**: Anchor every street, neighborhood, terrain rise, and landmark in true latitude/longitude coordinates (`WGS84` projected onto local tangent-plane meters).
- **Zero-Key Immediate Execution**: Run locally out of the box on Windows, macOS, and Linux in Visual Studio Code with zero paid API keys or cloud accounts required.
- **Architectural Realism & Performance**: Pair physically based rendering (PBR), procedural anisotropic facade textures, dynamic lighting, and spatial chunk streaming (`180m × 180m` tiles) with adaptive performance profiles (`High`, `Balanced`, `Performance`) and software-WebGL detection.
- **Production Backend Architecture**: Provide complete Supabase PostgreSQL + PostGIS migrations, Row Level Security (RLS) policies, authentication, and storage schemas alongside seamless Local Demonstration Mode fallbacks.

---

## 3. Feature List

- **Three Curated Real-World Cities**:
  - **San Francisco** (Embarcadero, Financial District, SoMa, Telegraph Hill, San Francisco Bay)
  - **Paris** (Île de la Cité, Hôtel de Ville, Louvre Axis, River Seine)
  - **Kyoto** (Higashiyama, Gion/Hanamikoji, Kamo River, Yasaka Pagoda)
- **Walking & Driving Modes**: Smooth character locomotion with jumping/gravity, OBB building collision, shoreline boundaries, plus a drivable Grand Tourer sedan with headlights and taillights.
- **5 Camera Perspectives**: Follow (`third-person`), First-Person (`first-person`), Free-Fly (`free-fly`), Top-Down (`top-down`), and Cinematic Orbit (`cinematic`).
- **6 Explorable 3D Building Interiors**: Ferry Building, Transamerica Pyramid, Coit Tower, SFMOMA, Louvre Glass Pyramid, and Yasaka Pagoda — complete with walkable staircases, columns, lighting, and clickable interactive exhibits.
- **Traffic & Pedestrian Simulation**: Road-aware vehicles and sidewalk pedestrians driven by zero-allocation animation loops with user-adjustable density sliders.
- **Time of Day & Weather**: Morning, Afternoon, Sunset, and Night illumination (streetlights, illuminated skyscraper windows, stars) plus Clear, Cloudy, Rain particles, Fog, and optional live **Open-Meteo** weather sync.
- **MapLibre GL Search & Routing**: Live geographical map with OpenStreetMap/CARTO tiles, Nominatim geocoding, OSRM walking/driving route calculation (with local street-grid fallback), and 3D route ribbons.
- **Procedural Environmental Audio**: Web Audio API wind, rain, footsteps, vehicle engine hum, and UI feedback activated strictly on user click.
- **Accessibility & WebGL Fallback**: Mobile touch joystick + look pad, keyboard navigation, reduced-motion support, and an accessible 2D GIS & Architectural Directory when WebGL is unavailable.

---

## 4. Screenshots

> Replace these placeholders with actual captured screenshots after running the local preview.

| View | Preview Placeholder |
| --- | --- |
| San Francisco Embarcadero & Financial District | `docs/screenshots/san-francisco-3d.png` (Pending capture) |
| Building Interior Explorer (Ferry Building Nave) | `docs/screenshots/interior-ferry-building.png` (Pending capture) |
| MapLibre GL Routing & Location Inspector | `docs/screenshots/maplibre-routing.png` (Pending capture) |

---

## 5. Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Zustand, Lucide Icons
- **3D Rendering**: Three.js, React Three Fiber (`@react-three/fiber`), `@react-three/drei`
- **GIS & Mapping**: MapLibre GL, OpenStreetMap Nominatim, OSRM, Overpass API
- **Backend & Database**: Express (`server.ts`), Supabase (`@supabase/supabase-js`), PostgreSQL + PostGIS
- **Testing**: Vitest, Testing Library, JSDOM

---

## 6. System Requirements

- **OS**: Windows 10/11, macOS 12+, or modern Linux
- **Node.js**: v20.0.0 or newer (v22+ recommended)
- **Browser**: Chrome 110+, Edge 110+, Firefox 115+, or Safari 16+ with WebGL2 enabled

---

## 7. Prerequisites

1. Install **Node.js LTS**: [https://nodejs.org](https://nodejs.org)
2. Install **Git**: [https://git-scm.com](https://git-scm.com)
3. Install **Visual Studio Code**: [https://code.visualstudio.com](https://code.visualstudio.com)

---

## 8. Installation

```bash
git clone <your-repository-url>
cd virtual-city-explorer
npm install
```

---

## 9. Windows Setup

1. Open **PowerShell** or **Command Prompt** (or VS Code's integrated terminal).
2. Verify Node and npm are on your PATH:
   ```powershell
   node -v
   npm -v
   ```
3. If PowerShell blocks `npm` scripts due to execution policy, run:
   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
   ```
4. Install packages and start the server:
   ```powershell
   npm install
   npm run dev
   ```

---

## 10. Visual Studio Code Setup

1. Open Visual Studio Code and select **File → Open Folder...** → choose the project root.
2. Recommended extensions:
   - `dbaeumer.vscode-eslint` (ESLint)
   - `esbenp.prettier-vscode` (Prettier)
   - `bradlc.vscode-tailwindcss` (Tailwind CSS IntelliSense)
3. Open the integrated terminal with ``Ctrl + ` `` (backtick) and run `npm run dev`.
4. Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 11. Environment Variables

Copy `.env.example` to `.env` only if you want to enable optional cloud services:

```env
APP_URL="http://localhost:3000"
PORT=3000

# Optional Supabase (leave blank for Local Demonstration Mode)
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Optional MapLibre custom vector style URL
VITE_MAP_STYLE_URL=
VITE_MAPTILER_API_KEY=

# Optional server-side keys
GEMINI_API_KEY=
OPENWEATHER_API_KEY=
```

> **Security Rule**: Never prefix private secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) with `VITE_`. Never commit `.env` to Git.

---

## 12. Local Development

Start the full-stack Express + Vite server on port `3000`:

```bash
npm run dev
```

To run only the Vite frontend client without Express `/api/*` routes:

```bash
npm run dev:client
```

---

## 13. Production Build

Build the optimized static bundle into `dist/`:

```bash
npm run build
```

Preview the production bundle locally:

```bash
npm run preview
```

Or run the production Express server serving `dist/` + `/api/*`:

```bash
NODE_ENV=production npm start
```

---

## 14. City Data Configuration

Cities live in `src/data/cities/` (`sanFrancisco.ts`, `paris.ts`, `kyoto.ts`) and are registered in `src/data/cities/index.ts`.
To add a new city without touching the 3D engine:
1. Create a new file implementing `CityDefinition` (`origin`, `roads`, `landmarks`, `pois`, `parks`, `waterZones`, `hills`, `interiors`).
2. Use `latLngToLocal(coord, origin)` from `src/utils/geo.ts` so every landmark aligns accurately with WGS84 coordinates.
3. Add the city to `BUILTIN_CITIES` in `src/data/cities/index.ts` or call `registerCustomCity(city)` dynamically.

---

## 15. 3D Asset Configuration

- Hero landmarks use multi-part composite PBR `THREE.Group` models in `src/city/buildings/LandmarkMeshes.tsx`.
- Procedural textures (`CanvasTexture` with `SRGBColorSpace` and anisotropic filtering) are generated in `src/engine/rendering/materials.ts`.
- To add `.glb` / `.gltf` / `.ktx2` models, place compressed assets in `public/assets/models/` or Supabase Storage and reference their storage URLs in the `uploaded_assets` metadata table.

---

## 16. Geographic Data Sources

- **Coordinate System**: WGS84 (`EPSG:4326`) projected onto a local tangent-plane metric grid (`+X = East`, `-Z = North`, `+Y = Up`).
- **Attribution**: All road networks and landmark coordinates are derived from OpenStreetMap (`© OpenStreetMap contributors, ODbL`) and municipal GIS coordinates. Procedurally generated urban infill buildings are explicitly labeled `Procedural Context Block` in the Location Inspector.

---

## 17. API Integration Matrix

| Integration | Purpose | Pricing | API Key? | Limits & License | Fallback |
| --- | --- | --- | --- | --- | --- |
| **MapLibre GL + CARTO/OSM** | Interactive 2D GIS basemap | Free | No | Standard OSM/CARTO attribution | Works offline with vector markers |
| **OSM Nominatim** | Address & place geocoding | Free | No | Max 1 req/sec fair use | Local city POI & street directory |
| **OSRM Public Router** | Walking & driving street routes | Free | No | Best-effort public demo server | Local street-grid path generator |
| **OSM Overpass (`/api/osm/buildings`)** | Live building footprints | Free | No | 15-min server cache + rate limit | Built-in curated GIS + chunk generator |
| **Open-Meteo** | Real-time city weather | Free | No | 10,000 req/day non-commercial | Local weather presets |
| **Supabase** | Auth, PostgreSQL/PostGIS, Storage | Free tier / Paid | Yes (Project URL + Anon Key) | 500MB DB, 1GB Storage (Free) | Complete Local Demonstration Mode |

---

## 18. Backend Configuration (Supabase)

1. Create a free project at [https://supabase.com](https://supabase.com).
2. In **Project Settings → API**, copy the **Project URL** (`VITE_SUPABASE_URL`) and **anon public key** (`VITE_SUPABASE_ANON_KEY`) into `.env`.
3. Never expose `service_role` in frontend code; place it only in server-side `SUPABASE_SERVICE_ROLE_KEY`.

---

## 19. Database Configuration (PostgreSQL + PostGIS)

1. Open the **SQL Editor** in your Supabase Dashboard.
2. Copy the entire contents of `supabase/migrations/001_initial_schema.sql` and run it.
3. This provisions:
   - `profiles`, `cities`, `neighborhoods`, `points_of_interest`, `favorite_cities`, `saved_locations`, `exploration_history`, and `uploaded_assets`
   - PostGIS `GEOGRAPHY(POINT, 4326)` spatial columns + `GIST` index
   - `find_nearby_pois(lat, lng, radius_meters)` spatial RPC function
   - Row Level Security (RLS) policies scoping private records to `auth.uid()`

---

## 20. Authentication Configuration

- Email/Password sign-in, sign-up, and password reset work automatically via Supabase Auth when configured, or via Local Demonstration Mode (`localStorage`) when unconfigured.
- To enable **Google OAuth**, go to **Supabase Dashboard → Authentication → Providers → Google**, supply your Google OAuth Client ID/Secret, and add your deployment URL (e.g. `http://localhost:3000` and your Vercel/Netlify URL) to **Redirect URLs**.

---

## 21. Storage Configuration

1. In **Supabase Dashboard → Storage**, create buckets:
   - `city-media` (public read for city/landmark thumbnails)
   - `city-3d-assets` (for `.glb`, `.gltf`, `.ktx2` files up to 50MB)
2. Store only the storage path and metadata in `public.uploaded_assets` rather than binary blobs inside PostgreSQL rows.

---

## 22. Testing

Run TypeScript type-checking and all unit + integration tests:

```bash
npm run lint
npm test
```

Watch mode during active development:

```bash
npm run test:watch
```

---

## 23. Performance Optimization

- **Zero Per-Frame React State**: Player position, velocity, FPS, and vehicle/pedestrian agents update via mutable refs (`playerTelemetry` and `useFrame`) without re-rendering React components.
- **Spatial Chunk Streaming**: Cities stream `180m × 180m` chunks around the player and cache up to 80 recent chunks.
- **Adaptive Quality**: `detectWebGLCapabilities()` probes hardware vs. software WebGL (SwiftShader/llvmpipe) and tunes DPR, shadow map size, chunk radius, and traffic/pedestrian counts across `High`, `Balanced`, and `Performance` presets.

---

## 24. Security

- **Security Headers**: Configured in `server.ts`, `vercel.json`, and `netlify.toml` (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`).
- **Rate Limiting & Validation**: `/api/*` endpoints enforce per-IP rate limiting and strict lat/lng bounds validation.
- **Database RLS**: All user tables require `auth.uid() = user_id` on PostgreSQL via Supabase Row Level Security.

---

## 25. Vercel Deployment

1. Push your repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Vercel automatically detects `vercel.json` (`npm run build`, output `dist/`, SPA rewrites, and security headers).
4. Add optional `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Project Settings → Environment Variables.

---

## 26. Netlify Deployment

1. Push your repository to GitHub.
2. Import the site in [Netlify](https://app.netlify.com).
3. Netlify automatically reads `netlify.toml` (`npm run build`, publish `dist/`, SPA `/* -> /index.html` redirect, and security headers).
4. Add optional `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Site configuration → Environment variables**.

---

## 27. GitHub Publishing

```bash
git init
git add .
git commit -m "Initial commit: Virtual City Explorer"
git branch -M main
git remote add origin https://github.com/<your-username>/virtual-city-explorer.git
git push -u origin main
```

---

## 28. Troubleshooting

- **Black or slow 3D viewport**: Open **Settings → Graphics Quality Profile** and select **Performance**, or enable **Accessible 2D GIS Directory Mode**.
- **MapLibre tiles not loading**: Check internet access to `basemaps.cartocdn.com` or supply a custom `VITE_MAP_STYLE_URL` in `.env`.
- **Port 3000 already in use**: Set `PORT=3001` in `.env` or close the conflicting process.

---

## 29. Known Limitations

- Built-in cities model detailed downtown corridors (~1.4 km radius) with verified landmarks and procedural infill blocks; expanding to full metro-scale requires streaming live Overpass/vector-tile building footprints.
- Traffic agents follow road centerlines and do not simulate full multi-car collision avoidance at unmarked intersections.
- Building interiors are provided for 6 flagship landmarks rather than every procedural infill block.

---

## 30. Future Development Possibilities

- Live Overpass / Overture Maps 3D building polygon extrusion across any arbitrary global coordinate.
- Multiplayer shared exploration sessions via Supabase Realtime Presence.
- Custom user-uploaded GLB landmark submission pipeline with Draco/KTX2 compression.

---

## 31. License & Attribution

Released under the [MIT License](LICENSE).
Geographical map data and routing powered by OpenStreetMap (`© OpenStreetMap contributors, ODbL`), CARTO, Nominatim, OSRM, and Open-Meteo.
