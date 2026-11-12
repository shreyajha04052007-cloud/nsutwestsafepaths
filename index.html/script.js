// Initialize the map centered between Dhansa Bus Stand and NSUT West Campus.
const startCoords = [28.5833, 76.9535];
const endCoords = [28.5816, 76.9114];
const STORAGE_KEY = 'nsut-west-hazards';
const SAMPLE_DATA_VERSION_KEY = 'nsut-west-hazard-samples-version';

const map = L.map('map').setView([28.5825, 76.9325], 13);

const mapTilerKey = 'vYDHWotlJv9lMXBKuJXq';

L.tileLayer(`https://api.maptiler.com/maps/streets-v4/{z}/{x}/{y}.png?key=${mapTilerKey}`, {
  tileSize: 512,
  zoomOffset: -1,
  minZoom: 1,
  attribution:
    '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> ' +
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  crossOrigin: true
}).addTo(map);

L.marker(startCoords).addTo(map)
  .bindPopup('<b>Dhansa Bus Stand</b><br>Route Start Point');

L.marker(endCoords).addTo(map)
  .bindPopup('<b>NSUT West Campus</b><br>Jaffarpur, New Delhi');

const defaultHazards = [
  { lat: 28.5838, lng: 76.9420, type: 'pothole', severity: 'High', desc: 'Large deep pothole right before Rawta Mor', source: 'demo' },
  { lat: 28.5830, lng: 76.9310, type: 'waterlogging', severity: 'Medium', desc: 'Waterlogging near low-lying stretch during heavy rain', source: 'demo' },
  { lat: 28.5839, lng: 76.9470, type: 'pothole', severity: 'Medium', desc: 'Demo sample: uneven road surface near Dhansa Road', source: 'demo' },
  { lat: 28.5836, lng: 76.9380, type: 'waterlogging', severity: 'Low', desc: 'Demo sample: possible water accumulation after rain', source: 'demo' },
  { lat: 28.5828, lng: 76.9260, type: 'pothole', severity: 'Low', desc: 'Demo sample: small pothole on the campus approach', source: 'demo' },
  { lat: 28.5823, lng: 76.9195, type: 'waterlogging', severity: 'Medium', desc: 'Demo sample: low-lying section may collect water', source: 'demo' },
  { lat: 28.5819, lng: 76.9150, type: 'pothole', severity: 'Medium', desc: 'Demo sample: damaged road edge near NSUT West', source: 'demo' }
];

const routeLine = L.polyline([
  startCoords,
  [28.5840, 76.9400],
  [28.5828, 76.9250],
  endCoords
], { color: '#10b981', weight: 5, opacity: 0.8 }).addTo(map);

const hazards = loadStoredHazards();
const hazardMarkers = [];

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function loadStoredHazards() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(SAMPLE_DATA_VERSION_KEY, '2');
      return defaultHazards.map((hazard) => ({ ...hazard }));
    }

    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      throw new Error('Saved hazards are not a list');
    }

    const savedHazards = parsed.map((hazard) => {
      const isSample = defaultHazards.some((sample) =>
        sample.lat === hazard.lat &&
        sample.lng === hazard.lng &&
        sample.type === hazard.type &&
        sample.desc === hazard.desc
      );
      return { ...hazard, source: hazard.source || (isSample ? 'demo' : 'user') };
    });

    if (localStorage.getItem(SAMPLE_DATA_VERSION_KEY) !== '2') {
      defaultHazards.forEach((sample) => {
        const alreadySaved = savedHazards.some((hazard) =>
          hazard.lat === sample.lat &&
          hazard.lng === sample.lng &&
          hazard.type === sample.type &&
          hazard.desc === sample.desc
        );
        if (!alreadySaved) savedHazards.push({ ...sample });
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedHazards));
      localStorage.setItem(SAMPLE_DATA_VERSION_KEY, '2');
    }

    return savedHazards;
  } catch (error) {
    console.warn('Unable to read saved hazards:', error);
    return defaultHazards.map((hazard) => ({ ...hazard }));
  }
}

function persistHazards() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(hazards));
  } catch (error) {
    console.warn('Unable to save hazards:', error);
  }
}

function getRiskLevel() {
  const reportedHazards = hazards.filter((hazard) => hazard.source !== 'demo');
  if (!reportedHazards.length) return 'Unverified';

  const total = reportedHazards.length;
  const critical = reportedHazards.filter((hazard) => hazard.severity === 'High').length;
  const moderate = reportedHazards.filter((hazard) => hazard.severity === 'Medium').length;

  if (critical >= 2 || total >= 4) return 'High';
  if (critical >= 1 || moderate >= 2) return 'Moderate';
  return 'Low';
}

function renderRouteStatus() {
  const distanceKm = 3.2;
  const etaMinutes = Math.max(10, Math.round(distanceKm / 0.85 * 10));
  const riskLevel = getRiskLevel();
  const riskColors = {
    Unverified: '#64748b',
    Low: '#16a34a',
    Moderate: '#f59e0b',
    High: '#dc2626'
  };

  const adviceMap = {
    Unverified: 'No browser-submitted reports yet. Sample markers are illustrative; route safety is unverified.',
    Low: 'Recommended route is stable with light conditions. Continue on the main road.',
    Moderate: 'Proceed with caution. A few route hazards remain and wet conditions may slow traffic.',
    High: 'Avoid delays if possible. Route is currently high risk due to the number or severity of hazards.'
  };

  document.getElementById('route-distance').textContent = `${distanceKm.toFixed(1)} km`;
  document.getElementById('route-eta').textContent = `${etaMinutes} min`;
  document.getElementById('hazard-count').textContent = String(hazards.length);
  document.getElementById('risk-level').textContent = riskLevel;
  document.getElementById('risk-level').style.color = riskColors[riskLevel];
  document.getElementById('route-advice').textContent = adviceMap[riskLevel] || adviceMap.Low;
  renderHazardList();
}

function getFilteredHazards() {
  const filter = document.getElementById('hazard-filter')?.value || 'all';
  if (filter === 'all') return hazards;
  return hazards.filter((hazard) => hazard.type === filter);
}

function renderHazardList() {
  const list = document.getElementById('hazard-list');
  if (!list) return;

  const filteredHazards = [...getFilteredHazards()].sort((a, b) => {
    const severityPriority = { High: 3, Medium: 2, Low: 1 };
    return (severityPriority[b.severity] || 0) - (severityPriority[a.severity] || 0);
  });

  if (!filteredHazards.length) {
    list.innerHTML = '<li class="hazard-item"><p>No hazards match this filter.</p></li>';
    return;
  }

  list.innerHTML = filteredHazards.map((hazard) => {
    const actualIndex = hazards.indexOf(hazard);
    return `
      <li class="hazard-item ${hazard.type}" data-index="${actualIndex}" data-lat="${hazard.lat}" data-lng="${hazard.lng}">
        <button class="hazard-delete" data-index="${actualIndex}" aria-label="Delete ${escapeHTML(hazard.type)} alert">×</button>
        <div class="hazard-item-header">
          <strong>${escapeHTML(hazard.type)}</strong>
          <span class="hazard-severity ${escapeHTML(hazard.severity)}">${escapeHTML(hazard.severity)}</span>
        </div>
        <span class="hazard-source">${hazard.source === 'demo' ? 'Sample data' : 'Browser report'}</span>
        <p>${escapeHTML(hazard.desc)}</p>
      </li>
    `;
  }).join('');
}

function renderHazard(hazard) {
  const color = hazard.type === 'pothole' ? '#ef4444' : '#3b82f6';
  const marker = L.marker([hazard.lat, hazard.lng], {
    icon: L.divIcon({
      className: 'custom-hazard-marker',
      html: `<span style="background:${color};border:3px solid #fff;display:block;width:18px;height:18px;border-radius:50%;box-shadow:0 2px 8px rgba(15,23,42,0.2);"></span>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    })
  }).addTo(map);

  marker.hazard = hazard;
  hazardMarkers.push(marker);

  const photo = hazard.photoURL
    ? `<img src="${hazard.photoURL}" alt="Reported road hazard">`
    : '';
  marker.bindPopup(`
    <strong style="text-transform:capitalize;">${escapeHTML(hazard.type)}</strong><br>
    <b>Source:</b> ${hazard.source === 'demo' ? 'Sample data (not verified)' : 'Browser report'}<br>
    <b>Severity:</b> ${escapeHTML(hazard.severity)}<br>
    <b>Details:</b> ${escapeHTML(hazard.desc)}
    ${photo}
  `);
}

function clearHazardMarkers() {
  hazardMarkers.forEach((marker) => map.removeLayer(marker));
  hazardMarkers.length = 0;
}

function updateLayerVisibility() {
  const routeVisible = document.querySelector('[data-layer="route"]')?.checked ?? true;
  const hazardsVisible = document.querySelector('[data-layer="hazards"]')?.checked ?? true;

  routeLine.setStyle({ opacity: routeVisible ? 0.8 : 0, weight: routeVisible ? 5 : 0 });
  hazardMarkers.forEach((marker) => {
    const visibility = hazardsVisible ? 1 : 0;
    marker.setStyle({
      opacity: visibility,
      fillOpacity: visibility * 0.9,
      weight: visibility ? 3 : 0
    });
  });
}

hazards.forEach(renderHazard);
renderRouteStatus();

let selectedLat = null;
let selectedLng = null;
let tempMarker = null;
let previewPhotoURL = null;
const photoURLs = [];

map.on('click', (event) => {
  setSelectedLocation(event.latlng.lat, event.latlng.lng, 'Location selected from map.');
});

function setSelectedLocation(lat, lng, message) {
  selectedLat = lat;
  selectedLng = lng;
  if (tempMarker) map.removeLayer(tempMarker);
  tempMarker = L.marker([selectedLat, selectedLng]).addTo(map)
    .bindPopup('Selected location for report').openPopup();
  document.getElementById('location-status').textContent = message;
}

document.getElementById('use-location').addEventListener('click', () => {
  const status = document.getElementById('location-status');
  if (!navigator.geolocation) {
    status.textContent = 'Location is not supported by this browser. Click the map to choose a location.';
    return;
  }

  status.textContent = 'Requesting location permission...';
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords;
      setSelectedLocation(latitude, longitude, 'Using your current location.');
      map.setView([latitude, longitude], 16);
    },
    (error) => {
      console.error('Unable to get current location:', error);
      status.textContent = 'Could not get your location. Allow location access or click the map.';
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

document.querySelectorAll('[data-layer]').forEach((toggle) => {
  toggle.addEventListener('change', updateLayerVisibility);
});

document.getElementById('hazard-filter').addEventListener('change', () => {
  renderHazardList();
});

document.getElementById('hazard-list').addEventListener('click', (event) => {
  const deleteButton = event.target.closest('.hazard-delete');
  if (deleteButton) {
    const index = Number(deleteButton.dataset.index);
    if (Number.isNaN(index) || index < 0 || index >= hazards.length) return;

    const [removedHazard] = hazards.splice(index, 1);
    persistHazards();
    clearHazardMarkers();
    hazards.forEach(renderHazard);
    renderRouteStatus();

    if (removedHazard && tempMarker) {
      map.removeLayer(tempMarker);
      tempMarker = null;
    }
    return;
  }

  const item = event.target.closest('.hazard-item');
  if (!item) return;

  const index = Number(item.dataset.index);
  if (Number.isNaN(index) || index < 0 || index >= hazards.length) return;

  const targetHazard = hazards[index];
  const targetMarker = hazardMarkers.find((marker) => marker.hazard === targetHazard);
  if (targetMarker) {
    map.flyTo([targetHazard.lat, targetHazard.lng], 16, { duration: 0.8 });
    targetMarker.openPopup();
  }
});

document.getElementById('reset-hazards').addEventListener('click', () => {
  const confirmed = window.confirm('Reset to the default route alerts? This clears any added reports from this browser.');
  if (!confirmed) return;

  clearHazardMarkers();
  hazards.length = 0;
  defaultHazards.forEach((hazard) => hazards.push({ ...hazard }));
  persistHazards();
  hazards.forEach(renderHazard);
  renderRouteStatus();
});

document.getElementById('hazard-photo').addEventListener('change', (event) => {
  const file = event.target.files[0];
  const preview = document.getElementById('photo-preview');
  const status = document.getElementById('photo-status');

  if (!file) {
    preview.hidden = true;
    preview.removeAttribute('src');
    previewPhotoURL = null;
    status.textContent = 'Photo preview only; automatic pothole detection is not connected yet.';
    return;
  }

  if (!file.type.startsWith('image/')) {
    event.target.value = '';
    preview.hidden = true;
    preview.removeAttribute('src');
    previewPhotoURL = null;
    status.textContent = 'Choose an image file to preview.';
    return;
  }

  previewPhotoURL = URL.createObjectURL(file);
  photoURLs.push(previewPhotoURL);
  preview.src = previewPhotoURL;
  preview.hidden = false;
  status.textContent = 'Photo ready to attach to your report. AI detection is not connected yet.';
});

window.addEventListener('beforeunload', () => {
  photoURLs.forEach((url) => URL.revokeObjectURL(url));
});

document.getElementById('hazard-form').addEventListener('submit', (event) => {
  event.preventDefault();

  const type = document.getElementById('hazard-type').value;
  const severity = document.getElementById('hazard-severity').value;
  const desc = document.getElementById('hazard-desc').value.trim();

  if (!desc) {
    document.getElementById('hazard-desc').focus();
    return;
  }

  const lat = selectedLat ?? 28.5832;
  const lng = selectedLng ?? 76.9350;
  const hazard = { lat, lng, type, severity, desc, photoURL: previewPhotoURL };
  hazard.source = 'user';

  hazards.push(hazard);
  persistHazards();
  renderHazard(hazard);
  renderRouteStatus();

  if (tempMarker) {
    map.removeLayer(tempMarker);
    tempMarker = null;
  }

  selectedLat = null;
  selectedLng = null;
  document.getElementById('hazard-form').reset();
  document.getElementById('photo-preview').hidden = true;
  document.getElementById('photo-preview').removeAttribute('src');
  document.getElementById('photo-status').textContent =
    'Photo preview only; automatic pothole detection is not connected yet.';
  document.getElementById('location-status').textContent =
    'Or click the map to choose the hazard location.';
  previewPhotoURL = null;
  alert('Hazard reported successfully!');
});

async function fetchRouteWeather() {
  try {
    const response = await fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=28.5833&longitude=76.9535&current_weather=true'
    );
    if (!response.ok) {
      throw new Error(`Weather request failed: ${response.status}`);
    }

    const data = await response.json();
    const currentWeather = data.current_weather;
    if (!currentWeather) {
      throw new Error('Current weather data is unavailable');
    }

    const weatherCodeMap = {
      0: 'Clear Sky',
      1: 'Mostly Clear',
      2: 'Partly Cloudy',
      3: 'Cloudy',
      45: 'Foggy',
      48: 'Foggy',
      51: 'Light Drizzle',
      53: 'Moderate Drizzle',
      55: 'Heavy Drizzle',
      61: 'Light Rain',
      63: 'Rain',
      65: 'Heavy Rain',
      80: 'Showers',
      81: 'Heavy Showers',
      82: 'Stormy Showers'
    };

    document.getElementById('temp-val').textContent = `${currentWeather.temperature} °C`;
    document.getElementById('wind-val').textContent = `${currentWeather.windspeed} km/h`;
    document.getElementById('rain-val').textContent =
      currentWeather.weathercode >= 50 ? 'Active rain' : '0.0 mm';
    document.getElementById('cond-val').textContent =
      weatherCodeMap[currentWeather.weathercode] || 'Variable Conditions';
  } catch (error) {
    console.error('Unable to fetch route weather:', error);
    document.getElementById('temp-val').textContent = '-- °C';
    document.getElementById('wind-val').textContent = '-- km/h';
    document.getElementById('rain-val').textContent = '-- mm';
    document.getElementById('cond-val').textContent = 'Weather unavailable';
  }
}

fetchRouteWeather();
