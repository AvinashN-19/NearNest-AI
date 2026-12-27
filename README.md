# NearNest AI

**Discover Nearby. Explore Everywhere.**

A full-stack, mobile-friendly travel discovery, AI trip planning, live ticket price search, emergency safety, and offline return navigation platform built with React, Vite, Tailwind CSS, Leaflet, OpenStreetMap, and a lightweight Node.js backend.

---

## Features

- **Location Detection & Search**: Detect your live GPS location or search cities worldwide using OpenStreetMap Nominatim.
- **Explore Nearby Places**: Real OpenStreetMap discovery across 8 categories (Tourist Attractions, Parks & Gardens, Historical Places, Temples & Churches, Museums, Waterfalls, Viewpoints, Adventure Activities) with real multi-source photography and descriptions (Wikipedia, Wikidata, Wikimedia Commons).
- **Hotels & Accommodation**: Nearby hotels, hostels, guest houses, and resorts with distance, website, and Google Maps links.
- **Restaurants & Cafés**: Nearby restaurants, cafés, fast food, bakeries, and food courts with live cuisine filtering and search.
- **AI Trip Planner & Travel Mode**: 9-step trip wizard, daily start/end times, weather-aware suggestions (Open-Meteo), OSRM route optimization, multi-day stay suggestions, visit countdown timer, simple manual money tracker, shareable summary, and printable PDF itinerary.
- **Real-Time Entry Ticket Search**: Secure backend (`server/index.js`) powered by the **Tavily Search API** (and optional **Google Gemini** extraction) to search official tourism sites, display ticket prices, flag source conflicts, and link to official booking pages.
- **Emergency Help & Safety Mode**: Floating red **SOS** button across the app, pure native `tel:112` calling (country-aware), separate sharing flows for Emergency Services and multi-select Emergency Contacts (Web Share API, SMS for Android/iOS, WhatsApp), live GPS accuracy readout, nearby police stations and hospitals from OpenStreetMap, offline cache, and **Lost Traveller Mode (`I AM LOST`)**.
- **Offline Return Navigation**: Save your starting point in IndexedDB, record a breadcrumb travel trail (`START EXPLORING` / `STOP RECORDING`), navigate back using the live GPS bearing compass (`TAKE ME BACK`) or reversed waypoints (`FOLLOW MY PREVIOUS PATH BACK`), and download polite OpenStreetMap offline map packs before entering low-signal zones.
- **Favourites**: Bookmark places locally in `localStorage`.

---

## Software Requirements

- **Node.js** `18.0` or newer (LTS recommended — Node `20+` or `22+` works great)
- **Visual Studio Code (VS Code)** — [code.visualstudio.com](https://code.visualstudio.com/)
- A modern browser (**Chrome**, **Edge**, **Firefox**, or **Safari**)
- Internet connection for `npm install`, live OpenStreetMap discovery, photos, weather, routing, and live ticket search.

---

## Setup Guide (Step-by-Step)

### 1. Install Node.js
1. Visit [nodejs.org](https://nodejs.org/) and download the **LTS** installer for your OS (Windows / macOS / Linux).
2. Run the installer with default options.
3. Verify installation by opening a terminal and running:
   ```bash
   node -v
   npm -v
   ```
   Both commands should print version numbers (e.g. `v20.x.x` and `10.x.x`).

### 2. Unzip & Open in VS Code
1. Extract **`NearNest-AI-Complete-Project.zip`** to any folder on your computer.
2. Open **VS Code**.
3. Click **File → Open Folder…** and select the extracted project folder.
4. Open the integrated terminal in VS Code: **Terminal → New Terminal** (or press `` Ctrl+` ``).

### 3. Install Dependencies
Run inside the project folder:
```bash
npm install
```
This installs React, Vite, Tailwind CSS, Leaflet, React Leaflet, Lucide Icons, and React Router. (No extra backend packages are required — the backend uses built-in Node.js modules.)

### 4. Create Your Own `.env` File
This project uses a `.env` file for **live entry ticket price search** (keys stay strictly on the backend and are never exposed to the browser).

1. Make a copy of `.env.example` and rename the copy to **`.env`** in the project root folder.
   - **Windows PowerShell:** `Copy-Item .env.example .env`
   - **macOS / Linux / Git Bash:** `cp .env.example .env`
2. Open `.env` and fill in your keys:
   ```env
   TAVILY_API_KEY=tvly-your-actual-key-here
   GEMINI_API_KEY=
   PORT=3001
   ```
3. Where to get your own **free** API keys:
   - **Tavily Search API (Required for Live Ticket Search — 1,000 free searches/month, no credit card):**
     1. Sign up at [app.tavily.com](https://app.tavily.com/).
     2. Copy your API key (starts with `tvly-`).
     3. Paste it as `TAVILY_API_KEY=...` in your `.env`.
   - **Google Gemini API (Optional — enables grounded AI sentence extraction):**
     1. Visit [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
     2. Create a free API key and paste it into `GEMINI_API_KEY=...`.
     3. If left blank, NearNest AI automatically uses its built-in deterministic multi-source rule extractor.

> **Important:** Never commit or share your `.env` file. `.gitignore` already excludes `.env`, `.env.local`, and `.env.*.local`.

### 5. Run the Complete Application (Frontend + Backend)
```bash
npm run dev:full
```
This starts both:
- **Frontend (Vite):** `http://localhost:5173`
- **Ticket Search Backend (Node.js):** `http://localhost:3001` (automatically proxied under `/api`)

*(Alternatively, you can run `npm run server` and `npm run dev` in two separate VS Code terminals.)*

### 6. Open the Website
Open your browser and go to:
```
http://localhost:5173
```

---

## Available npm Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev:full` | Starts both the backend API (`:3001`) and Vite frontend (`:5173`) |
| `npm run dev` | Starts only the Vite frontend (`:5173`) |
| `npm run server` | Starts only the live ticket search backend (`:3001`) |
| `npm run build` | Creates a production build in `dist/` |
| `npm run preview` | Previews the production build locally |

---

## Verify Everything Works

- Backend health check: open `http://localhost:3001/api/health` or `http://localhost:5173/api/health`  
  Expected response when `.env` is configured:
  ```json
  { "ok": true, "tavilyConfigured": true, "geminiConfigured": false }
  ```
- Emergency Help page: `http://localhost:5173/#/emergency`
- Offline Return Navigation: `http://localhost:5173/#/return`

---

## Project Structure

```text
├── public/              # Service worker (sw.js) & static assets
├── server/
│   ├── index.js         # Zero-dependency Node.js ticket search backend
│   ├── priceExtractor.js# Multi-source & optional Gemini price extractor
│   └── dev.js           # Starts backend + Vite together
├── src/
│   ├── assets/          # Bundled editorial destination photographs
│   ├── components/      # Reusable UI, maps, compass, trip & modal components
│   ├── context/         # AppContext (location, favourites, trip, travel mode)
│   ├── hooks/           # Custom hooks (nearby places, enrichment, active trip)
│   ├── pages/           # Home, Explore, Hotels, Restaurants, Planner, Favourites, Emergency, Offline Return, About
│   ├── services/        # Overpass, Nominatim, enrichment, weather, routing, ticket search, offline storage
│   ├── utils/           # Geo/URL builders, emergency numbers, return math, recommender, trip generator
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .env.example         # Placeholder environment config (safe to share)
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
└── vite.config.js       # Vite + /api proxy to port 3001
```

---

## Troubleshooting Common Errors

- **`'node' or 'npm' is not recognized`**: Node.js is not installed or VS Code needs to be restarted after installing Node.js.
- **Live Ticket Search says "API Key Required" / `tavilyConfigured: false`**:
  - Confirm your file is named exactly `.env` (not `.env.txt` or `.env.example`).
  - Confirm `TAVILY_API_KEY=` contains your real key from [app.tavily.com](https://app.tavily.com/).
  - Stop (`Ctrl+C`) and restart `npm run dev:full`.
- **Port `5173` or `3001` already in use (`EADDRINUSE`)**: Close the previous terminal/Node process using that port, or change `PORT` in `.env` (and update `vite.config.js` proxy target to match).
- **GPS permission blocked or unavailable**: Click the lock/settings icon in your browser's address bar and allow **Location** access. Note that mobile phones require **HTTPS** (e.g., deploying to Vercel or Netlify) for GPS, Web Share, and compass sensors.
- **`112` button opens a browser dialog on desktop**: Desktop computers do not have a phone dialler. On **Android Chrome** and **iPhone Safari**, `tel:112` opens the native phone dialler pre-filled with `112`.
- **OpenStreetMap / Overpass temporarily slow or busy**: Wait a few seconds and click **Retry**; NearNest AI automatically falls back across 4 public Overpass mirrors and caches results locally.
- **Build or dependency issues**: Delete `node_modules` and re-run `npm install`.

---

## Deploy for Free on Vercel (Frontend + Backend Together)

NearNest AI includes Vercel Serverless Functions in `api/` and a `vercel.json` config so both the React frontend and `/api/*` backend deploy together on one Vercel project:

1. Push this project folder to **GitHub** (`.gitignore` already excludes `.env`, `node_modules/`, `dist/`, and `.vercel/`).
2. Sign in to [vercel.com](https://vercel.com/) → **Add New… → Project** → import your GitHub repository.
3. Confirm settings (auto-detected from `vercel.json`):
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Under **Environment Variables**, add:
   - `TAVILY_API_KEY` — your Tavily key from [app.tavily.com](https://app.tavily.com/) *(Required for Live Entry Ticket Search)*
   - `GEMINI_API_KEY` — *(Optional)* your Gemini key from [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
5. Click **Deploy**. Your live HTTPS URL (`https://your-project.vercel.app`) works automatically for GPS, Web Share, compass sensors, offline return maps, and `/api/tickets/search`.
6. After deploying, verify `https://your-project.vercel.app/api/health` returns `{ "ok": true, "tavilyConfigured": true, ... }`.

*(If you change environment variables in Vercel later, redeploy once so the updated values take effect.)*

## Data Attribution

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL).
- Places & emergency facilities via [Overpass API](https://overpass-api.de/).
- Geocoding via [Nominatim](https://nominatim.openstreetmap.org/).
- Photos & summaries via [Wikipedia](https://www.wikipedia.org/), [Wikidata](https://www.wikidata.org/), and [Wikimedia Commons](https://commons.wikimedia.org/).
- Weather via [Open-Meteo](https://open-meteo.com/).
- Routing via [OSRM](https://project-osrm.org/).
