# Disaster Eye

Disaster Eye is a static disaster-awareness dashboard that shows local weather, recent earthquake activity, safety tips, a live map, and emergency contacts.

## Features

- Live weather for the detected or searched location
- City/location search using Open-Meteo geocoding
- Current-location support with IP-based fallback
- Recent global earthquake feed from USGS
- Map markers for selected location and earthquakes
- Automatic alert messages for risky weather and strong nearby earthquakes
- Emergency contact list for India
- Responsive design for desktop and mobile

## Tech Stack

- HTML
- CSS
- JavaScript
- Leaflet
- OpenStreetMap map tiles
- Open-Meteo weather and geocoding APIs
- USGS earthquake GeoJSON feed

## How To Run

Open the project folder in a terminal and start a local server:

```bash
python -m http.server 8000
```

Then open:

```text
http://127.0.0.1:8000/
```

You can also open `index.html` directly, but using a local server is recommended for browser location and network behavior.

## Project Structure

```text
disaster-eye/
├── index.html
├── style.css
├── app.js
└── data/
    └── emergency-contacts.js
```

## Notes

- No API key is required for the current weather implementation.
- Internet access is required for live weather, map tiles, location lookup, and earthquake data.
- Emergency information should always be confirmed with official local authorities during a real disaster.
