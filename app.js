const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_API_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const EARTHQUAKE_API_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson';
const IPAPI_URL = 'https://ipapi.co/json/';

const DEFAULT_LOCATION = {
  latitude: 28.6139,  
  longitude: 77.209,
  label: 'New Delhi, India',
};

const elements = {
  map: document.getElementById('map'),
  mapStatus: document.getElementById('map-status'),
  weatherIcon: document.getElementById('weather-icon'),
  locationName: document.getElementById('location-name'),
  temperature: document.getElementById('temperature'),
  weatherDescription: document.getElementById('weather-description'),
  humidity: document.getElementById('humidity'),
  windSpeed: document.getElementById('wind-speed'),
  weatherUpdated: document.getElementById('weather-updated'),
  weatherStatus: document.getElementById('weather-status'),
  alertBanner: document.getElementById('alert-banner'),
  alertText: document.getElementById('alert-text'),
  tipsGrid: document.getElementById('tips-grid'),
  contactsList: document.getElementById('contacts-list'),
  locationForm: document.getElementById('location-form'),
  locationSearch: document.getElementById('location-search'),
  useLocationButton: document.getElementById('use-location'),
  earthquakeList: document.getElementById('earthquake-list'),
  earthquakeStatus: document.getElementById('earthquake-status'),
};

const state = {
  currentLocation: null,
  map: null,
  userMarker: null,
  earthquakeLayer: null,
  weatherData: null,
  earthquakeData: null,
};

function setText(element, value) {
  if (element) element.textContent = value;
}

function setStatus(element, value, tone = 'neutral') {
  if (!element) return;
  element.textContent = value;
  element.dataset.tone = tone;
}

function setControlsDisabled(disabled) {
  const submitButton = elements.locationForm?.querySelector('button[type="submit"]');
  [submitButton, elements.useLocationButton, elements.locationSearch].forEach((control) => {
    if (control) control.disabled = disabled;
  });
}

function initMap() {
  if (!elements.map) return;

  if (!globalThis.L) {
    elements.map.classList.add('map-fallback');
    elements.map.textContent = 'Map unavailable. Connect to the internet and reload to load map tiles.';
    setStatus(elements.mapStatus, 'Map unavailable', 'warning');
    return;
  }

  state.map = globalThis.L.map('map', {
    scrollWheelZoom: true,
  }).setView([DEFAULT_LOCATION.latitude, DEFAULT_LOCATION.longitude], 5);

  const tileLayer = globalThis.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(state.map);

  tileLayer.on('tileerror', () => {
    setStatus(elements.mapStatus, 'Map tiles unavailable', 'warning');
  });

  state.earthquakeLayer = globalThis.L.layerGroup().addTo(state.map);
  setStatus(elements.mapStatus, 'Map ready', 'success');
}

function getUserLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          label: 'Current location',
        });
      },
      () => resolve(null),
      {
        enableHighAccuracy: false,
        maximumAge: 300000,
        timeout: 8000,
      }
    );
  });
}

async function fetchIpLocation() {
  try {
    const response = await fetch(IPAPI_URL);
    if (!response.ok) throw new Error('Location lookup failed');

    const data = await response.json();
    const latitude = Number(data.latitude);
    const longitude = Number(data.longitude);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

    return {
      latitude,
      longitude,
      label: [data.city, data.region, data.country_name].filter(Boolean).join(', ') || 'Approximate location',
    };
  } catch {
    return null;
  }
}

async function getBestLocation() {
  setStatus(elements.weatherStatus, 'Detecting location...', 'neutral');

  const deviceLocation = await getUserLocation();
  if (deviceLocation) return deviceLocation;

  const ipLocation = await fetchIpLocation();
  if (ipLocation) return ipLocation;

  return DEFAULT_LOCATION;
}

async function searchLocation(query) {
  const params = new URLSearchParams({
    name: query,
    count: '1',
    language: 'en',
    format: 'json',
  });

  const response = await fetch(`${GEOCODE_API_URL}?${params.toString()}`);
  if (!response.ok) throw new Error('Location search failed');

  const data = await response.json();
  const place = data.results?.[0];
  if (!place) throw new Error('No matching location found');

  return {
    latitude: Number(place.latitude),
    longitude: Number(place.longitude),
    label: [place.name, place.admin1, place.country].filter(Boolean).join(', '),
  };
}

async function fetchWeather(latitude, longitude) {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
    timezone: 'auto',
  });

  const response = await fetch(`${WEATHER_API_URL}?${params.toString()}`);
  if (!response.ok) throw new Error('Weather fetch failed');
  return response.json();
}

async function fetchEarthquakes() {
  const response = await fetch(EARTHQUAKE_API_URL);
  if (!response.ok) throw new Error('Earthquake fetch failed');
  return response.json();
}

function getWeatherInfo(code, isDay) {
  const dayIcon = isDay ? '☀️' : '🌙';
  const weatherCodes = {
    0: ['Clear sky', dayIcon],
    1: ['Mainly clear', dayIcon],
    2: ['Partly cloudy', '⛅'],
    3: ['Overcast', '☁️'],
    45: ['Fog', '🌫️'],
    48: ['Depositing rime fog', '🌫️'],
    51: ['Light drizzle', '🌦️'],
    53: ['Moderate drizzle', '🌧️'],
    55: ['Dense drizzle', '🌧️'],
    56: ['Light freezing drizzle', '🌧️'],
    57: ['Dense freezing drizzle', '🌧️'],
    61: ['Slight rain', '🌧️'],
    63: ['Moderate rain', '🌧️'],
    65: ['Heavy rain', '⛈️'],
    66: ['Light freezing rain', '🌧️'],
    67: ['Heavy freezing rain', '⛈️'],
    71: ['Slight snow fall', '🌨️'],
    73: ['Moderate snow fall', '🌨️'],
    75: ['Heavy snow fall', '❄️'],
    77: ['Snow grains', '❄️'],
    80: ['Slight rain showers', '🌦️'],
    81: ['Moderate rain showers', '🌧️'],
    82: ['Violent rain showers', '⛈️'],
    85: ['Slight snow showers', '🌨️'],
    86: ['Heavy snow showers', '❄️'],
    95: ['Thunderstorm', '⛈️'],
    96: ['Thunderstorm with slight hail', '⛈️'],
    99: ['Thunderstorm with heavy hail', '⛈️'],
  };

  const [description, icon] = weatherCodes[code] || ['Weather data available', '🌡️'];
  return { description, icon };
}

function displayWeather(data, locationLabel) {
  const current = data?.current;
  const units = data?.current_units || {};

  if (!current) {
    displayWeatherUnavailable(locationLabel);
    return;
  }

  const weatherInfo = getWeatherInfo(Number(current.weather_code), Number(current.is_day));
  setText(elements.locationName, locationLabel);
  setText(elements.temperature, `${Math.round(current.temperature_2m)}${units.temperature_2m || '°C'}`);
  setText(elements.weatherDescription, weatherInfo.description);
  setText(elements.humidity, `${Math.round(current.relative_humidity_2m)}${units.relative_humidity_2m || '%'}`);
  setText(elements.windSpeed, `${Math.round(current.wind_speed_10m)} ${units.wind_speed_10m || 'km/h'}`);
  setText(elements.weatherUpdated, formatDateTime(current.time));
  setText(elements.weatherIcon, weatherInfo.icon);
  setStatus(elements.weatherStatus, 'Updated now', 'success');
}

function displayWeatherUnavailable(locationLabel) {
  setText(elements.locationName, locationLabel || 'Unknown');
  setText(elements.temperature, '--');
  setText(elements.weatherDescription, 'Unavailable');
  setText(elements.humidity, '--');
  setText(elements.windSpeed, '--');
  setText(elements.weatherUpdated, '--');
  setText(elements.weatherIcon, '🌡️');
  setStatus(elements.weatherStatus, 'Weather unavailable', 'warning');
}

function updateMapLocation(location) {
  if (!state.map || !globalThis.L) return;

  const latLng = [location.latitude, location.longitude];
  if (state.userMarker) {
    state.userMarker.setLatLng(latLng).setPopupContent(escapeHtml(location.label));
  } else {
    state.userMarker = globalThis.L.marker(latLng).addTo(state.map).bindPopup(escapeHtml(location.label));
  }

  state.map.setView(latLng, 7, { animate: true });
  setTimeout(() => state.map.invalidateSize(), 100);
}

function getNormalizedEarthquakes(earthquakeData) {
  return (earthquakeData?.features || [])
    .map((feature) => {
      const coordinates = feature.geometry?.coordinates || [];
      const longitude = Number(coordinates[0]);
      const latitude = Number(coordinates[1]);
      const depth = Number(coordinates[2]);
      const magnitude = Number(feature.properties?.mag);
      const time = Number(feature.properties?.time);

      if (![latitude, longitude, magnitude, time].every(Number.isFinite)) return null;

      return {
        latitude,
        longitude,
        depth: Number.isFinite(depth) ? depth : 0,
        magnitude,
        time,
        place: feature.properties?.place || 'Unknown location',
        url: feature.properties?.url || '',
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.time - a.time);
}

function renderEarthquakeMarkers(earthquakeData) {
  if (!state.map || !state.earthquakeLayer || !globalThis.L) return;

  state.earthquakeLayer.clearLayers();
  const earthquakes = getNormalizedEarthquakes(earthquakeData)
    .sort((a, b) => b.magnitude - a.magnitude)
    .slice(0, 80);

  earthquakes.forEach((earthquake) => {
    const isStrong = earthquake.magnitude >= 4.5;
    const marker = globalThis.L.circleMarker([earthquake.latitude, earthquake.longitude], {
      radius: Math.max(5, earthquake.magnitude * 2),
      color: isStrong ? '#e5484d' : '#f5a524',
      fillColor: isStrong ? '#e5484d' : '#f5a524',
      fillOpacity: 0.68,
      weight: 1,
    }).addTo(state.earthquakeLayer);

    marker.bindPopup(
      `<strong>Magnitude ${formatMagnitude(earthquake.magnitude)}</strong><br>` +
        `${escapeHtml(earthquake.place)}<br>` +
        `Depth ${Math.round(earthquake.depth)} km`
    );
  });
}

function renderEarthquakeList(earthquakeData) {
  if (!elements.earthquakeList) return;

  elements.earthquakeList.replaceChildren();
  const earthquakes = getNormalizedEarthquakes(earthquakeData).slice(0, 6);

  if (!earthquakes.length) {
    elements.earthquakeList.append(createEmptyState('No recent earthquake data available.'));
    setStatus(elements.earthquakeStatus, 'No data', 'warning');
    return;
  }

  earthquakes.forEach((earthquake) => {
    const item = document.createElement(earthquake.url ? 'a' : 'article');
    item.className = `earthquake-item ${earthquake.magnitude >= 4.5 ? 'strong' : ''}`;

    if (earthquake.url) {
      item.href = earthquake.url;
      item.target = '_blank';
      item.rel = 'noopener noreferrer';
    }

    const magnitude = document.createElement('span');
    magnitude.className = 'quake-magnitude';
    magnitude.textContent = `M ${formatMagnitude(earthquake.magnitude)}`;

    const content = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = earthquake.place;

    const details = document.createElement('p');
    details.textContent = `${formatDateTime(earthquake.time)} · ${Math.round(earthquake.depth)} km deep`;

    content.append(title, details);
    item.append(magnitude, content);
    elements.earthquakeList.append(item);
  });

  setStatus(elements.earthquakeStatus, `${earthquakes.length} latest shown`, 'success');
}

function showAlerts(weatherData, earthquakeData) {
  const alerts = [];
  const current = weatherData?.current;

  if (current) {
    const weatherCode = Number(current.weather_code);
    const temperature = Number(current.temperature_2m);

    if ([95, 96, 99].includes(weatherCode)) {
      alerts.push('Thunderstorm conditions detected. Stay indoors and avoid exposed areas.');
    }

    if ([65, 67, 82].includes(weatherCode)) {
      alerts.push('Heavy rain detected. Watch for flooding and avoid waterlogged roads.');
    }

    if (temperature >= 40) {
      alerts.push('Heat risk detected. Hydrate often and avoid long outdoor activity.');
    }

    if (temperature <= 3) {
      alerts.push('Cold weather risk detected. Keep warm and check on vulnerable people.');
    }
  }

  const earthquakes = getNormalizedEarthquakes(earthquakeData);
  const nearbyStrong = getNearbyStrongEarthquake(earthquakes, state.currentLocation);
  const globalStrong = earthquakes
    .filter((earthquake) => earthquake.magnitude >= 6)
    .sort((a, b) => b.magnitude - a.magnitude)[0];

  if (nearbyStrong) {
    alerts.push(
      `Nearby earthquake: M ${formatMagnitude(nearbyStrong.magnitude)} near ${nearbyStrong.place}, about ${Math.round(
        nearbyStrong.distance
      )} km away.`
    );
  } else if (globalStrong) {
    alerts.push(`Major global earthquake: M ${formatMagnitude(globalStrong.magnitude)} near ${globalStrong.place}.`);
  }

  renderAlerts(alerts);
}

function getNearbyStrongEarthquake(earthquakes, location) {
  if (!location) return null;

  return earthquakes
    .map((earthquake) => ({
      ...earthquake,
      distance: getDistanceKm(location.latitude, location.longitude, earthquake.latitude, earthquake.longitude),
    }))
    .filter((earthquake) => earthquake.magnitude >= 4.5 && earthquake.distance <= 1000)
    .sort((a, b) => b.magnitude - a.magnitude)[0];
}

function renderAlerts(alerts) {
  if (!elements.alertText || !elements.alertBanner) return;

  elements.alertText.replaceChildren();

  if (!alerts.length) {
    elements.alertBanner.classList.remove('active');
    elements.alertText.textContent = 'No current warnings for the selected location. Stay alert and check local updates.';
    return;
  }

  elements.alertBanner.classList.add('active');
  alerts.forEach((alert) => {
    const item = document.createElement('p');
    item.className = 'alert-item';
    item.textContent = alert;
    elements.alertText.append(item);
  });
}

function renderSafetyTips() {
  const tips = [
    {
      title: 'Flood Preparedness',
      body: 'Keep an emergency kit ready, know evacuation routes, and never drive through floodwater.',
    },
    {
      title: 'Heat Safety',
      body: 'Drink water often, avoid midday sun, and rest in shaded or cooled places.',
    },
    {
      title: 'Earthquake Ready',
      body: 'Drop, cover, and hold on. Secure heavy furniture and keep a torch nearby.',
    },
    {
      title: 'Storm Awareness',
      body: 'Monitor alerts, charge devices, close windows, and keep essential supplies reachable.',
    },
    {
      title: 'Fire Response',
      body: 'Leave early, stay low under smoke, and call emergency services from a safe location.',
    },
    {
      title: 'Family Plan',
      body: 'Agree on a meeting point, save key phone numbers, and practice emergency drills.',
    },
  ];

  elements.tipsGrid?.replaceChildren(
    ...tips.map((tip) => {
      const card = document.createElement('article');
      card.className = 'tip-card';

      const title = document.createElement('h3');
      title.textContent = tip.title;

      const body = document.createElement('p');
      body.textContent = tip.body;

      card.append(title, body);
      return card;
    })
  );
}

function renderEmergencyContacts() {
  if (!elements.contactsList) return;

  const contacts = Array.isArray(globalThis.emergencyContacts) ? globalThis.emergencyContacts : [];
  elements.contactsList.replaceChildren();

  if (!contacts.length) {
    elements.contactsList.append(createEmptyState('Emergency contacts could not be loaded.'));
    return;
  }

  contacts.forEach((contact) => {
    const item = document.createElement('article');
    item.className = 'contact-item';

    const title = document.createElement('strong');
    title.textContent = contact.name;

    const body = document.createElement('p');
    body.textContent = contact.description;

    const link = document.createElement('a');
    const phone = sanitizePhone(contact.phone);
    link.href = `tel:${phone}`;
    link.textContent = contact.phone;

    item.append(title, body, link);
    elements.contactsList.append(item);
  });
}

async function loadDashboardForLocation(location) {
  state.currentLocation = location;
  setText(elements.locationName, location.label);
  updateMapLocation(location);
  setStatus(elements.weatherStatus, 'Loading weather...', 'neutral');
  setStatus(elements.earthquakeStatus, 'Loading...', 'neutral');

  const [weatherResult, earthquakeResult] = await Promise.allSettled([
    fetchWeather(location.latitude, location.longitude),
    fetchEarthquakes(),
  ]);

  state.weatherData = weatherResult.status === 'fulfilled' ? weatherResult.value : null;
  state.earthquakeData = earthquakeResult.status === 'fulfilled' ? earthquakeResult.value : null;

  if (state.weatherData) {
    displayWeather(state.weatherData, location.label);
  } else {
    console.error(weatherResult.reason);
    displayWeatherUnavailable(location.label);
  }

  if (state.earthquakeData) {
    renderEarthquakeMarkers(state.earthquakeData);
    renderEarthquakeList(state.earthquakeData);
  } else {
    console.error(earthquakeResult.reason);
    renderEarthquakeList(null);
  }

  showAlerts(state.weatherData, state.earthquakeData);
}

async function refreshDashboard(locationPromise) {
  setControlsDisabled(true);

  try {
    const location = locationPromise ? await locationPromise : await getBestLocation();
    await loadDashboardForLocation(location);
  } catch (error) {
    console.error(error);
    setStatus(elements.weatherStatus, error.message || 'Could not update', 'danger');
  } finally {
    setControlsDisabled(false);
  }
}

function bindControls() {
  elements.locationForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = elements.locationSearch?.value.trim();
    if (!query) return;

    setStatus(elements.weatherStatus, 'Searching location...', 'neutral');
    refreshDashboard(searchLocation(query));
  });

  elements.useLocationButton?.addEventListener('click', () => {
    refreshDashboard(getBestLocation());
  });
}

function createEmptyState(message) {
  const empty = document.createElement('p');
  empty.className = 'empty-state';
  empty.textContent = message;
  return empty;
}

function sanitizePhone(phone) {
  return String(phone || '').replace(/[^\d+]/g, '');
}

function formatMagnitude(value) {
  return Number(value).toFixed(1);
}

function formatDateTime(value) {
  const date = typeof value === 'number' ? new Date(value) : new Date(value);
  if (Number.isNaN(date.getTime())) return '--';

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRadians(degrees) {
  return degrees * (Math.PI / 180);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

async function init() {
  initMap();
  bindControls();
  renderSafetyTips();
  renderEmergencyContacts();
  await refreshDashboard();
}

init();
