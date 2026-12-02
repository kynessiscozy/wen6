/**
 * Non-blocking local weather widget for #wxLine (home drawer) and #p2WxLine (report drawer).
 * Uses Open-Meteo with Beijing fallback when geolocation is not granted; fails silently offline.
 */

const WMO_MAP = {
  0: ['☀️', '晴'],
  1: ['🌤️', '晴间多云'],
  2: ['⛅', '多云'],
  3: ['☁️', '阴'],
  45: ['🌫️', '雾'],
  48: ['🌫️', '冻雾'],
  51: ['🌦️', '小毛毛雨'],
  53: ['🌦️', '毛毛雨'],
  55: ['🌧️', '浓毛毛雨'],
  61: ['🌧️', '小雨'],
  63: ['🌧️', '中雨'],
  65: ['🌧️', '大雨'],
  71: ['🌨️', '小雪'],
  73: ['🌨️', '中雪'],
  75: ['❄️', '大雪'],
  80: ['🌦️', '阵雨'],
  81: ['🌧️', '中阵雨'],
  82: ['⛈️', '强阵雨'],
  95: ['⛈️', '雷阵雨'],
};

let fetched = false;

function renderWeather({ icon, temp, desc, city, wind }) {
  const targets = [
    { wrap: 'wxLine', icon: 'wxIcon', primary: 'wxPrimary', secondary: 'wxSecondary' },
    { wrap: 'p2WxLine', icon: 'p2WxIcon', primary: 'p2WxPrimary', secondary: 'p2WxSecondary' },
  ];
  targets.forEach((t) => {
    const wrap = document.getElementById(t.wrap);
    const iconEl = document.getElementById(t.icon);
    const primaryEl = document.getElementById(t.primary);
    const secondaryEl = document.getElementById(t.secondary);
    if (!wrap || !primaryEl) return;
    if (iconEl) iconEl.textContent = icon;
    primaryEl.textContent = `${Math.round(temp)}°C · ${desc}`;
    if (secondaryEl) secondaryEl.textContent = `${city} · 风速 ${Math.round(wind)} km/h`;
    wrap.style.display = '';
  });
}

async function fetchWeather(lat, lon, city) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return;
    const data = await res.json();
    const cur = data?.current;
    if (!cur || typeof cur.temperature_2m !== 'number') return;
    const [icon, desc] = WMO_MAP[cur.weather_code] || ['🌤️', '多云'];
    renderWeather({
      icon,
      temp: cur.temperature_2m,
      desc,
      city,
      wind: Number(cur.wind_speed_10m || 0),
    });
  } catch {
    // Offline or blocked network: keep weather hidden silently.
  } finally {
    clearTimeout(timer);
  }
}

function loadWeatherOnce() {
  if (fetched) return;
  fetched = true;
  // Default to Beijing so we never trigger unexpected permission prompts on boot.
  fetchWeather(39.9042, 116.4074, '北京');
}

export function initWeather() {
  // Fetch lazily when user opens a menu drawer or after idle
  const bind = (id) => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', loadWeatherOnce, { once: true });
  };
  bind('homeMenuBtn');
  bind('p2MenuBtn');
}
