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

const WX_ICON = {
  '☀️': 'sun', '🌤️': 'cloud-sun', '⛅': 'cloud-sun', '☁️': 'cloud', '🌫️': 'fog',
  '🌦️': 'drizzle', '🌧️': 'rain', '🌨️': 'snow', '❄️': 'snow', '⛈️': 'thunder',
};

/** 只取数、不碰 DOM，穿搭工具与首页小组件共用。 */
async function fetchWeatherData(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&timezone=auto`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const data = await res.json();
    const cur = data?.current;
    if (!cur || typeof cur.temperature_2m !== 'number') return null;
    const [glyph, label] = WMO_MAP[cur.weather_code] || ['🌤️', '多云'];
    return {
      icon: WX_ICON[glyph] || 'cloud',
      glyph,
      label,
      temp: Math.round(cur.temperature_2m),
      hum: Number(cur.relative_humidity_2m ?? 0),
      wind: Number(cur.wind_speed_10m || 0),
    };
  } catch {
    // Offline or blocked network: callers degrade silently.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWeather(lat, lon, city) {
  const wx = await fetchWeatherData(lat, lon);
  if (!wx) return;
  currentWx = { ...wx, city };
  renderWeather({ icon: wx.glyph, temp: wx.temp, desc: wx.label, city, wind: wx.wind });
}

function loadWeatherOnce() {
  if (fetched) return;
  fetched = true;
  // Default to Beijing so we never trigger unexpected permission prompts on boot.
  fetchWeather(39.9042, 116.4074, '北京');
}

/* ------------------------------------------------------------------
   供工具页复用的天气 / 定位接口（tools2 的穿搭与风水工具直接引用）：
   getWxGeo()      已定位的城市与经纬度，没有则返回 null；
   requestGeo()    主动申请浏览器定位并回填城市名，失败时抛错由调用方提示；
   ensureWeather() 拉一次实时天气，返回穿搭工具需要的扁平字段；
   getWxNow()      返回上一次 ensureWeather() 的结果（不联网）。
   ------------------------------------------------------------------ */
let currentGeo = null;
let currentWx = null;
let pendingWx = null;

const NEAREST_CITY = [
  { name: '北京', lat: 39.9042, lon: 116.4074 },
  { name: '上海', lat: 31.2304, lon: 121.4737 },
  { name: '广州', lat: 23.1291, lon: 113.2644 },
  { name: '成都', lat: 30.5728, lon: 104.0668 },
  { name: '西安', lat: 34.3416, lon: 108.9398 },
  { name: '武汉', lat: 30.5928, lon: 114.3055 },
  { name: '沈阳', lat: 41.8057, lon: 123.4315 },
  { name: '乌鲁木齐', lat: 43.8256, lon: 87.6168 },
];

function nearestCity(lat, lon) {
  let best = NEAREST_CITY[0];
  let bestDist = Infinity;
  NEAREST_CITY.forEach((city) => {
    const d = (city.lat - lat) ** 2 + ((city.lon - lon) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bestDist) { bestDist = d; best = city; }
  });
  return best.name;
}

/** 已获得的定位（城市名 + 经纬度）；没有定位时返回 null。 */
export function getWxGeo() {
  return currentGeo ? { ...currentGeo } : null;
}

/** 主动申请定位；被拒绝或超时会抛错，调用方负责提示。 */
export function requestGeo() {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.reject(new Error('当前浏览器不支持定位'));
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        currentGeo = { city: nearestCity(lat, lon), lat, lon };
        resolve({ ...currentGeo });
      },
      (err) => reject(new Error(err?.message || '定位授权失败')),
      { timeout: 8000, maximumAge: 10 * 60 * 1000, enableHighAccuracy: false },
    );
  });
}

/** 上一轮拉到的天气（穿搭工具读取的扁平字段）。 */
export function getWxNow() {
  return currentWx ? { ...currentWx } : null;
}

/** 拉一次天气；并发调用复用同一个请求，失败返回 null（调用方静默降级）。 */
export function ensureWeather() {
  if (pendingWx) return pendingWx;
  const lat = currentGeo?.lat ?? 39.9042;
  const lon = currentGeo?.lon ?? 116.4074;
  const city = currentGeo?.city || '北京';
  pendingWx = fetchWeatherData(lat, lon)
    .then((wx) => {
      currentWx = wx ? { ...wx, city } : null;
      return currentWx;
    })
    .finally(() => { pendingWx = null; });
  return pendingWx;
}

export function initWeather() {
  // Fetch lazily when user opens a menu drawer or after idle
  const bind = (id) => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', loadWeatherOnce, { once: true });
  };
  bind('homeMenuBtn');
  bind('p2MenuBtn');
  // 首页天气卡同时是穿搭工具入口：点一下就拉天气并打开工具。
  // 只绑首页这张；报告抽屉里的 p2WxLine 仅作读数，不做跳转。
  const card = document.getElementById('wxLine');
  if (card) {
    const openStyle = () => { window.openStyleTool?.(); };
    card.addEventListener('click', openStyle);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openStyle(); }
    });
  }
}
