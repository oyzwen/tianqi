// 应用主控逻辑：状态管理、UI 渲染、搜索联想、路由同步与交互事件

import {
  getWeatherMeta,
  getWeatherSvg,
  getWindDirection,
  getWindScale,
  getAqiMeta,
  getUvMeta,
  getHumidityMeta,
  getPollenMeta
} from './weather-codes.js';
import {
  HOT_CITIES,
  searchCities,
  resolveCity,
  reverseGeocode
} from './city-resolver.js';
import {
  getCityFromUrl,
  syncCityToUrl
} from './router.js';
import { fetchWeatherBundle } from './api.js';

const STORAGE_UNIT_KEY = 'tq_unit';
const STORAGE_RECENT_KEY = 'tq_recent_cities';
const STORAGE_LAST_CITY_KEY = 'tq_last_city';
const DEFAULT_CITY = '北京';
const MAX_QUICK_CITIES = HOT_CITIES.length;

const state = {
  unit: localStorage.getItem(STORAGE_UNIT_KEY) === 'F' ? 'F' : 'C',
  currentPlace: null,
  currentBundle: null,
  lastQuery: '',
  recentCities: loadRecentCities(),
  suggestions: [],
  activeSuggestIdx: -1,
  suggestSeq: 0,
  loadSeq: 0
};

// DOM 引用
const $ = (id) => document.getElementById(id);
const els = {
  brandHome: $('brandHome'),
  searchWrap: $('searchWrap'),
  searchForm: $('searchForm'),
  cityInput: $('cityInput'),
  clearInputBtn: $('clearInputBtn'),
  suggestList: $('suggestList'),
  locateBtn: $('locateBtn'),
  unitToggleBtn: $('unitToggleBtn'),
  unitLabel: $('unitLabel'),
  quickChips: $('quickChips'),
  errorBanner: $('errorBanner'),
  errorTitle: $('errorTitle'),
  errorDesc: $('errorDesc'),
  retryBtn: $('retryBtn'),
  fallbackBeijingBtn: $('fallbackBeijingBtn'),
  weatherMain: $('weatherMain'),
  cityName: $('cityName'),
  cityRegion: $('cityRegion'),
  localTime: $('localTime'),
  currentIcon: $('currentIcon'),
  currentTemp: $('currentTemp'),
  currentCondition: $('currentCondition'),
  todayRange: $('todayRange'),
  feelsLike: $('feelsLike'),
  aqiBadge: $('aqiBadge'),
  heroPollen: $('heroPollen'),
  heroPrecip: $('heroPrecip'),
  heroHumidity: $('heroHumidity'),
  heroWind: $('heroWind'),
  heroUv: $('heroUv'),
  heroVisibility: $('heroVisibility'),
  hourlySummary: $('hourlySummary'),
  hourlyScroll: $('hourlyScroll'),
  hourlyChart: $('hourlyChart'),
  hourlyTrack: $('hourlyTrack'),
  hourlyPrev: $('hourlyPrev'),
  hourlyNext: $('hourlyNext'),
  aqiTag: $('aqiTag'),
  aqiValue: $('aqiValue'),
  aqiBarFill: $('aqiBarFill'),
  aqiDesc: $('aqiDesc'),
  windDirLabel: $('windDirLabel'),
  windSpeedVal: $('windSpeedVal'),
  windScaleDesc: $('windScaleDesc'),
  windArrow: $('windArrow'),
  uvTag: $('uvTag'),
  uvValue: $('uvValue'),
  uvDot: $('uvDot'),
  uvDesc: $('uvDesc'),
  humidityTag: $('humidityTag'),
  humidityVal: $('humidityVal'),
  humidityBarFill: $('humidityBarFill'),
  cloudDesc: $('cloudDesc'),
  pollenTag: $('pollenTag'),
  pollenVal: $('pollenVal'),
  pollenDot: $('pollenDot'),
  pollenDesc: $('pollenDesc'),
  daylightLen: $('daylightLen'),
  sunArcProgress: $('sunArcProgress'),
  sunArcDot: $('sunArcDot'),
  sunriseTime: $('sunriseTime'),
  sunsetTime: $('sunsetTime'),
  dailyList: $('dailyList'),
  dataProviderLink: $('dataProviderLink'),
  lastUpdated: $('lastUpdated'),
  toast: $('toast')
};

let toastTimer = null;
let suggestDebounce = null;

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('show');
  }, 2400);
}

function loadRecentCities() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_RECENT_KEY) || '[]');
    if (Array.isArray(parsed)) {
      return parsed
        .filter((item) => item && typeof item.label === 'string' && typeof item.query === 'string')
        .slice(0, MAX_QUICK_CITIES);
    }
  } catch (_) {}
  return [];
}

function saveRecentCity(label, query) {
  if (!label || label === '当前位置') return;
  const next = [
    { label, query: query || label },
    ...state.recentCities.filter((c) => c.label !== label)
  ].slice(0, MAX_QUICK_CITIES);
  state.recentCities = next;
  try {
    localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(next));
    localStorage.setItem(STORAGE_LAST_CITY_KEY, label);
  } catch (_) {}
}

// 温度转换与格式化
function convertTemp(celsius) {
  if (typeof celsius !== 'number' || Number.isNaN(celsius)) return null;
  return state.unit === 'F' ? (celsius * 9) / 5 + 32 : celsius;
}

function formatTemp(celsius, withUnit = false) {
  const val = convertTemp(celsius);
  if (val === null) return '--°';
  const rounded = Math.round(val);
  return withUnit ? `${rounded}°${state.unit}` : `${rounded}°`;
}

function formatVisibility(meters) {
  if (typeof meters !== 'number' || Number.isNaN(meters)) return '-- km';
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return km >= 10 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}

// 解析 Open-Meteo 当地 ISO 时间字符串（形如 "2026-12-15T16:15"）
function parseLocalIso(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return null;
  const [datePart, timePart = '00:00'] = isoStr.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  return { y, m, d, hh, mm, datePart, timePart: timePart.slice(0, 5) };
}

function getWeekdayLabel(dateStr, index) {
  if (index === 0) return '今天';
  if (index === 1) return '明天';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return names[dt.getDay()];
}

function isChinaPlace(place, timezone) {
  const cc = String(place?.countryCode || '').toUpperCase();
  if (place?.isCnLocal || cc === 'CN' || cc === 'HK' || cc === 'MO' || cc === 'TW') {
    return true;
  }
  const tz = String(timezone || '');
  return (
    tz === 'Asia/Shanghai' ||
    tz === 'Asia/Hong_Kong' ||
    tz === 'Asia/Macau' ||
    tz === 'Asia/Taipei' ||
    tz === 'Asia/Chongqing' ||
    tz === 'Asia/Harbin' ||
    tz === 'Asia/Urumqi'
  );
}

function formatLocalHeaderTime(isoStr, tzAbbr) {
  const p = parseLocalIso(isoStr);
  if (!p) return '实时气象数据';
  const dt = new Date(p.y, p.m - 1, p.d);
  const names = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const tzText = tzAbbr ? ` · ${tzAbbr}` : '';
  return `当地时间 ${p.m}月${p.d}日 ${names[dt.getDay()]} ${p.timePart}${tzText}`;
}

function showError(title, desc) {
  els.errorTitle.textContent = title;
  els.errorDesc.textContent = desc;
  els.errorBanner.classList.remove('hidden');
}

function hideError() {
  els.errorBanner.classList.add('hidden');
}

function setLoading(isLoading) {
  document.body.classList.toggle('is-loading', isLoading);
}

// 渲染快捷城市条（最近搜索靠前，固定展示与默认城市等量的条目，新增一个则挤掉末尾一个，不显示“最近”字样）
function renderQuickChips() {
  const activeName = state.currentPlace?.name || '';
  const items = [];
  const added = new Set();

  for (const r of state.recentCities) {
    if (added.has(r.label)) continue;
    added.add(r.label);
    items.push({ label: r.label, query: r.query });
    if (items.length >= MAX_QUICK_CITIES) break;
  }

  for (const h of HOT_CITIES) {
    if (items.length >= MAX_QUICK_CITIES) break;
    if (added.has(h.label)) continue;
    added.add(h.label);
    items.push({ label: h.label, query: h.query });
  }

  els.quickChips.innerHTML = items
    .map((item) => {
      const isActive = item.label === activeName;
      return `<button type="button" class="city-chip${isActive ? ' active' : ''}" data-city="${escapeHtml(item.query)}">${escapeHtml(item.label)}</button>`;
    })
    .join('');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 渲染完整天气视图
function renderWeather() {
  const place = state.currentPlace;
  const bundle = state.currentBundle;
  if (!place || !bundle) return;

  const { forecast, airQuality, fetchedAt } = bundle;
  const current = forecast.current || {};
  const hourly = forecast.hourly || {};
  const daily = forecast.daily || {};

  const isDay = current.is_day ?? 1;
  const meta = getWeatherMeta(current.weather_code, isDay);
  const conditionText = current.weather_text || meta.text;

  // 更新页面标题（背景固定为清爽晴空蓝）
  const tempText = formatTemp(current.temperature_2m);
  document.title = `${place.name} ${tempText} · ${conditionText} | 趣云天气`;

  // Hero 主区域
  els.cityName.textContent = place.name;
  els.cityRegion.textContent = place.region || place.country || '实时天气';
  if (isChinaPlace(place, forecast.timezone)) {
    els.localTime.textContent = '';
    els.localTime.classList.add('hidden');
  } else {
    els.localTime.textContent = formatLocalHeaderTime(current.time, forecast.timezone_abbreviation);
    els.localTime.classList.remove('hidden');
  }
  els.currentIcon.innerHTML = getWeatherSvg(current.weather_code, isDay);
  els.currentTemp.textContent = tempText;
  els.currentCondition.textContent = conditionText;

  const todayMax = daily.temperature_2m_max?.[0];
  const todayMin = daily.temperature_2m_min?.[0];
  els.todayRange.innerHTML = `<span class="temp-low">${formatTemp(todayMin)}</span><span class="temp-slash">/</span><span class="temp-high">${formatTemp(todayMax)}</span>`;
  els.feelsLike.textContent = `体感 ${formatTemp(current.apparent_temperature)}`;

  // 空气质量与花粉指数
  const airCurrent = airQuality?.current || {};
  const aqiVal = airCurrent.us_aqi;
  const pm25 = airCurrent.pm2_5;
  const pm10 = airCurrent.pm10;
  const aqiMeta = getAqiMeta(aqiVal);
  els.aqiBadge.textContent = typeof aqiVal === 'number' ? `${aqiMeta.label} · ${Math.round(aqiVal)}` : 'AQI 暂无';
  els.aqiBadge.dataset.aqiLevel = aqiMeta.level;

  const pollenMeta = getPollenMeta({
    airCurrent,
    weatherCurrent: current,
    latitude: place?.latitude
  });

  // 紫外线（取当前小时紫外线，若缺失回退今日峰值）
  const nowHourPrefix = (current.time || '').slice(0, 13);
  const hourIdx = (hourly.time || []).findIndex((t) => t.startsWith(nowHourPrefix));
  const currentUv = hourIdx >= 0 ? hourly.uv_index?.[hourIdx] : daily.uv_index_max?.[0];
  const uvVal = typeof currentUv === 'number' ? currentUv : daily.uv_index_max?.[0];
  const uvMeta = getUvMeta(uvVal);

  // 底部小矩形指标行：体感 → 降水 → 风速 → 湿度 → 紫外线 → 能见度（花粉仅在中/高/很高警示时展示）
  const precip = typeof current.precipitation === 'number' ? current.precipitation.toFixed(1) : '0.0';
  els.heroPrecip.textContent = `降水 ${precip} mm`;
  els.heroWind.textContent = `风速 ${Math.round(current.wind_speed_10m ?? 0)} km/h`;
  els.heroHumidity.textContent = `湿度 ${Math.round(current.relative_humidity_2m ?? 0)}%`;
  els.heroUv.textContent = typeof uvVal === 'number' ? `紫外线 ${uvMeta.label} · ${uvVal.toFixed(1)}` : '紫外线 暂无';
  els.heroUv.dataset.alertLevel = uvMeta.alertLevel;
  els.heroVisibility.textContent = `能见度 ${formatVisibility(current.visibility)}`;
  const showHeroPollen = pollenMeta.alertLevel && pollenMeta.alertLevel !== 'none';
  els.heroPollen.classList.toggle('hidden', !showHeroPollen);
  if (showHeroPollen) {
    els.heroPollen.textContent = `花粉 ${pollenMeta.tag} · ${pollenMeta.shortValue || pollenMeta.value}`;
    els.heroPollen.dataset.alertLevel = pollenMeta.alertLevel;
  } else {
    els.heroPollen.dataset.alertLevel = 'none';
  }

  // 24 小时预报
  renderHourly(current, hourly);

  // 未来 10 天预报
  renderDaily(daily);

  // 详细气象指标
  renderMetrics(current, hourly, daily, { aqiVal, pm25, pm10, aqiMeta }, { uvVal, uvMeta }, pollenMeta);

  // 数据源与更新时间
  if (els.dataProviderLink && bundle.provider) {
    els.dataProviderLink.textContent = bundle.provider;
    els.dataProviderLink.href = bundle.providerUrl || 'https://open-meteo.com/';
  }
  const hh = String(fetchedAt.getHours()).padStart(2, '0');
  const mm = String(fetchedAt.getMinutes()).padStart(2, '0');
  els.lastUpdated.textContent = `已于 ${hh}:${mm} 更新`;
  renderQuickChips();
}

function renderHourly(current, hourly) {
  const times = hourly.time || [];
  const temps = hourly.temperature_2m || [];
  const pops = hourly.precipitation_probability || [];
  const codes = hourly.weather_code || [];
  const isDays = hourly.is_day || [];

  // 找到最接近当前当地小时的索引
  const nowHourPrefix = (current.time || '').slice(0, 13); // "YYYY-MM-DDTHH"
  let startIdx = times.findIndex((t) => t.startsWith(nowHourPrefix));
  if (startIdx < 0) startIdx = 0;

  const slice = [];
  for (let i = startIdx; i < Math.min(startIdx + 24, times.length); i++) {
    slice.push({
      time: times[i],
      temp: temps[i],
      pop: pops[i] ?? 0,
      code: codes[i] ?? 0,
      isDay: isDays[i] ?? 1,
      isNow: i === startIdx
    });
  }

  if (slice.length === 0) {
    els.hourlyTrack.innerHTML = '';
    els.hourlyChart.innerHTML = '';
    return;
  }

  // 总结提示语
  const maxPop = Math.max(...slice.map((s) => s.pop || 0));
  const minT = Math.min(...slice.map((s) => s.temp));
  const maxT = Math.max(...slice.map((s) => s.temp));
  els.hourlySummary.textContent =
    maxPop >= 35
      ? `未来 24 小时最高降水概率 ${Math.round(maxPop)}%，气温 ${formatTemp(minT)} ~ ${formatTemp(maxT)}`
      : `未来 24 小时气温区间 ${formatTemp(minT)} ~ ${formatTemp(maxT)}，降水概率较低`;

  // 绘制 SVG 气温平滑折线图
  renderHourlySvgChart(slice);

  // 渲染逐小时卡片（与上方温度曲线 1:1 像素垂直对齐）
  const dropIcon = `<svg class="pop-drop" viewBox="0 0 12 16" fill="none" aria-hidden="true"><path d="M6 1.5C6 1.5 1.5 6.9 1.5 10.2a4.5 4.5 0 0 0 9 0C10.5 6.9 6 1.5 6 1.5Z" fill="#38BDF8" fill-opacity="0.9" stroke="#0369A1" stroke-width="1.15" stroke-linejoin="round"/></svg>`;
  els.hourlyTrack.innerHTML = slice
    .map((item, idx) => {
      const p = parseLocalIso(item.time);
      const label = item.isNow ? '现在' : `${String(p.hh).padStart(2, '0')}:00`;
      const popHtml = item.pop >= 15 ? `${dropIcon}<span>${Math.round(item.pop)}%</span>` : '';
      return `
        <div class="hour-item${item.isNow ? ' is-now' : ''}" data-hour-idx="${idx}" role="listitem">
          <span class="hour-time">${label}</span>
          <span class="hour-icon" aria-hidden="true">${getWeatherSvg(item.code, item.isDay)}</span>
          <span class="hour-pop">${popHtml}</span>
        </div>`;
    })
    .join('');
}

function buildMonotoneSplinePath(pts) {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;

  const dx = new Array(n - 1);
  const dy = new Array(n - 1);
  const slopes = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    dy[i] = pts[i + 1].y - pts[i].y;
    slopes[i] = dy[i] / dx[i];
  }

  // Fritsch-Carlson 切线计算
  const tangents = new Array(n);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];

  for (let i = 1; i < n - 1; i++) {
    const s0 = slopes[i - 1];
    const s1 = slopes[i];
    if (s0 * s1 <= 0) {
      tangents[i] = 0;
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tangents[i] = (w1 + w2) / (w1 / s0 + w2 / s1);
    }
  }

  // 防止过冲约束
  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / slopes[i];
      const b = tangents[i + 1] / slopes[i];
      const h = Math.hypot(a, b);
      if (h > 3) {
        const t = 3 / h;
        tangents[i] = t * a * slopes[i];
        tangents[i + 1] = t * b * slopes[i];
      }
    }
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const cp1x = pts[i].x + h;
    const cp1y = pts[i].y + tangents[i] * h;
    const cp2x = pts[i + 1].x - h;
    const cp2y = pts[i + 1].y - tangents[i + 1] * h;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
  }
  return d;
}

function renderHourlySvgChart(slice) {
  const itemW = 58;
  const gap = 8;
  const step = itemW + gap;
  const width = slice.length * itemW + Math.max(0, slice.length - 1) * gap;
  const height = 88;
  const padTop = 28;
  const padBottom = 14;
  const usableH = height - padTop - padBottom;

  els.hourlyChart.setAttribute('width', String(width));
  els.hourlyChart.setAttribute('height', String(height));
  els.hourlyChart.setAttribute('viewBox', `0 0 ${width} ${height}`);
  els.hourlyChart.style.width = `${width}px`;

  const vals = slice.map((s) => convertTemp(s.temp));
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const span = Math.max(2, maxVal - minVal);

  const pts = vals.map((v, idx) => {
    const x = idx * step + itemW / 2;
    const y = padTop + usableH - ((v - minVal) / span) * usableH;
    return { x, y, v, idx };
  });

  // 使用单调三次样条（Monotone Cubic Hermite，同 D3 curveMonotoneX）：
  // 斜率自然连续、丝滑无台阶感，且严格保单调不会在平段出现虚假鼓包
  const lineD = buildMonotoneSplinePath(pts);

  const last = pts[pts.length - 1];
  const areaD = `${lineD} L ${last.x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;

  const maxIdx = vals.indexOf(maxVal);
  const minIdx = vals.indexOf(minVal);

  const nodesHtml = pts
    .map((pt, idx) => {
      const isNow = idx === 0;
      const isMax = idx === maxIdx;
      const isMin = idx === minIdx;
      const dotR = isNow || isMax || isMin ? 3.8 : 2.8;
      const dotFill = isMax ? '#fbbf24' : isMin ? '#38bdf8' : '#ffffff';
      const dotStroke = isMax ? '#f59e0b' : '#38bdf8';
      const labelY = Math.max(16, pt.y - 10);
      return `
        <g class="chart-node${isNow ? ' is-active' : ''}" data-hour-idx="${idx}">
          <line class="chart-node-guide" x1="${pt.x.toFixed(1)}" y1="${(pt.y + 4).toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${height}" />
          <circle class="chart-node-dot" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="${dotR}" fill="${dotFill}" stroke="${dotStroke}" stroke-width="1.8" />
          <text class="chart-node-label" x="${pt.x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle">${Math.round(pt.v)}°</text>
        </g>`;
    })
    .join('');

  els.hourlyChart.innerHTML = `
    <defs>
      <linearGradient id="tempAreaGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.0"/>
      </linearGradient>
    </defs>
    <path d="${areaD}" fill="url(#tempAreaGrad)" />
    <path d="${lineD}" fill="none" stroke="#7dd3fc" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
    ${nodesHtml}`;
}

function renderDaily(daily) {
  const times = daily.time || [];
  const codes = daily.weather_code || [];
  const texts = daily.weather_text || [];
  const maxList = daily.temperature_2m_max || [];
  const minList = daily.temperature_2m_min || [];
  const pops = daily.precipitation_probability_max || [];

  if (!times.length) {
    els.dailyList.innerHTML = '';
    return;
  }

  const hasAnyPop = pops.some((p) => (p ?? 0) >= 15);
  els.dailyList.classList.toggle('no-pop', !hasAnyPop);

  const dropIcon = `<svg class="pop-drop" viewBox="0 0 12 16" fill="none" aria-hidden="true"><path d="M6 1.5C6 1.5 1.5 6.9 1.5 10.2a4.5 4.5 0 0 0 9 0C10.5 6.9 6 1.5 6 1.5Z" fill="#38BDF8" fill-opacity="0.9" stroke="#0369A1" stroke-width="1.15" stroke-linejoin="round"/></svg>`;

  els.dailyList.innerHTML = times
    .map((dateStr, idx) => {
      const dMin = minList[idx];
      const dMax = maxList[idx];
      const pop = pops[idx] ?? 0;
      const [, m, d] = dateStr.split('-');
      const condText = texts[idx] || getWeatherMeta(codes[idx], 1).text;
      const popHtml = pop >= 15 ? `${dropIcon}<span>${Math.round(pop)}%</span>` : '';

      return `
        <li class="daily-item">
          <div class="daily-day-wrap">
            <span class="daily-day">${getWeekdayLabel(dateStr, idx)}</span>
            <span class="daily-date">${Number(m)}/${Number(d)}</span>
          </div>
          <div class="daily-weather" title="${escapeHtml(condText)}">
            <span class="daily-icon" aria-hidden="true">${getWeatherSvg(codes[idx], 1)}</span>
            <span class="daily-cond">${escapeHtml(condText)}</span>
          </div>
          <div class="daily-right">
            <div class="daily-temps">
              <span class="daily-min">${formatTemp(dMin)}</span>
              <span class="daily-slash">/</span>
              <span class="daily-max">${formatTemp(dMax)}</span>
            </div>
            <span class="daily-pop">${popHtml}</span>
          </div>
        </li>`;
    })
    .join('');
}

function renderMetrics(current, hourly, daily, aqiInfo, uvInfo, pollenMeta) {
  // 1. 空气质量
  const { aqiVal, pm25, pm10, aqiMeta } = aqiInfo;
  els.aqiTag.textContent = aqiMeta.label;
  els.aqiTag.dataset.aqiLevel = aqiMeta.level;
  els.aqiValue.textContent = typeof aqiVal === 'number' ? Math.round(aqiVal) : '--';
  els.aqiBarFill.style.left = `${aqiMeta.percent}%`;
  const pm25Str = typeof pm25 === 'number' ? `${pm25.toFixed(1)}` : '--';
  const pm10Str = typeof pm10 === 'number' ? `${pm10.toFixed(1)}` : '--';
  els.aqiDesc.textContent = `PM2.5 ${pm25Str} · PM10 ${pm10Str} μg/m³`;

  // 2. 风力风向
  const windSpeed = current.wind_speed_10m ?? 0;
  const windDeg = current.wind_direction_10m ?? 0;
  els.windDirLabel.textContent = getWindDirection(windDeg);
  els.windSpeedVal.innerHTML = `${Math.round(windSpeed)} <small>km/h</small>`;
  els.windScaleDesc.textContent = getWindScale(windSpeed);
  els.windArrow.style.transform = `rotate(${Math.round(windDeg)}deg)`;

  // 3. 紫外线（复用顶部同一份评估结果并同步警示色）
  const { uvVal, uvMeta } = uvInfo;
  els.uvTag.textContent = uvMeta.label;
  els.uvTag.dataset.alertLevel = uvMeta.alertLevel;
  els.uvValue.textContent = typeof uvVal === 'number' ? uvVal.toFixed(1) : '--';
  els.uvDot.style.left = `${uvMeta.percent}%`;
  const maxUv = daily.uv_index_max?.[0];
  els.uvDesc.textContent =
    typeof maxUv === 'number' ? `${uvMeta.desc} · 峰值 ${maxUv.toFixed(1)}` : uvMeta.desc;

  // 4. 湿度与云量
  const rh = current.relative_humidity_2m;
  els.humidityTag.textContent = getHumidityMeta(rh);
  els.humidityVal.innerHTML = typeof rh === 'number' ? `${Math.round(rh)}<small>%</small>` : '--<small>%</small>';
  els.humidityBarFill.style.width = typeof rh === 'number' ? `${Math.min(100, Math.max(0, Math.round(rh)))}%` : '0%';
  const cloud = current.cloud_cover;
  els.cloudDesc.textContent = `当前云量 ${typeof cloud === 'number' ? Math.round(cloud) : '--'}%`;

  // 5. 花粉指数（复用顶部同一份评估结果并同步警示色）
  els.pollenTag.textContent = pollenMeta.tag;
  els.pollenTag.dataset.alertLevel = pollenMeta.alertLevel;
  els.pollenVal.innerHTML = `${pollenMeta.value} <small>${pollenMeta.unit}</small>`;
  els.pollenDot.style.left = `${pollenMeta.percent}%`;
  els.pollenDesc.textContent = pollenMeta.desc;

  // 6. 日出日落弧线
  renderSunArc(current.time, daily.sunrise?.[0], daily.sunset?.[0]);
}

function renderSunArc(currentIso, sunriseIso, sunsetIso) {
  const sr = parseLocalIso(sunriseIso);
  const ss = parseLocalIso(sunsetIso);
  const now = parseLocalIso(currentIso);

  els.sunriseTime.textContent = sr ? sr.timePart : '--:--';
  els.sunsetTime.textContent = ss ? ss.timePart : '--:--';

  if (!sr || !ss || !now) {
    els.daylightLen.textContent = '--';
    return;
  }

  const srMin = sr.hh * 60 + sr.mm;
  const ssMin = ss.hh * 60 + ss.mm;
  const nowMin = now.hh * 60 + now.mm;
  const daylight = Math.max(0, ssMin - srMin);
  const dHours = Math.floor(daylight / 60);
  const dMins = daylight % 60;
  els.daylightLen.textContent = `昼长 ${dHours}时${dMins}分`;

  const progress = daylight > 0 ? Math.min(1, Math.max(0, (nowMin - srMin) / daylight)) : 0;

  // 上半段正圆太阳拱弧：圆心 (105, 114.6)，半径 104.6，起点 (36, 36) → 顶点 (105, 10) → 终点 (174, 36)
  const radius = 104.6;
  const centerX = 105;
  const centerY = 114.6;
  const halfSpan = Math.asin(69 / radius); // ≈ 0.7204 rad
  const arcLen = typeof els.sunArcProgress.getTotalLength === 'function'
    ? els.sunArcProgress.getTotalLength()
    : radius * halfSpan * 2;
  els.sunArcProgress.style.strokeDasharray = `${arcLen.toFixed(1)}`;
  els.sunArcProgress.style.strokeDashoffset = `${(arcLen * (1 - progress)).toFixed(1)}`;

  const angle = Math.PI / 2 + halfSpan - progress * (halfSpan * 2);
  const cx = centerX + radius * Math.cos(angle);
  const cy = centerY - radius * Math.sin(angle);
  els.sunArcDot.setAttribute('cx', cx.toFixed(1));
  els.sunArcDot.setAttribute('cy', cy.toFixed(1));
  els.sunArcDot.style.opacity = nowMin >= srMin && nowMin <= ssMin ? '1' : '0.45';
}

// 按城市名称查询并加载
async function loadCityByQuery(query, { syncUrl = true, replaceUrl = false, forceRefresh = false } = {}) {
  const trimmed = String(query || '').trim();
  if (!trimmed) return;

  const seq = ++state.loadSeq;
  state.lastQuery = trimmed;
  setLoading(true);
  hideError();

  try {
    const place = await resolveCity(trimmed);
    if (seq !== state.loadSeq) return;

    if (!place) {
      setLoading(false);
      showError(
        `未找到“${trimmed}”`,
        '请检查名称拼写，支持城市/区县中文、拼音或英文（如 北京、昆山、lanzhou、Tokyo）。'
      );
      return;
    }

    await loadPlaceWeather(place, { syncUrl, replaceUrl, forceRefresh, seq, urlSlug: place.name });
  } catch (err) {
    if (seq !== state.loadSeq) return;
    setLoading(false);
    showError('天气数据获取失败', `${err.message || '请检查网络连接后重试'}。`);
  }
}

// 按已解析的地点对象加载天气
async function loadPlaceWeather(place, { syncUrl = true, replaceUrl = false, forceRefresh = false, seq = ++state.loadSeq, urlSlug } = {}) {
  setLoading(true);
  hideError();

  try {
    const bundle = await fetchWeatherBundle(place.latitude, place.longitude, {
      isChina: isChinaPlace(place, place.timezone),
      forceRefresh
    });
    if (seq !== state.loadSeq) return;

    state.currentPlace = place;
    state.currentBundle = bundle;

    const slug = urlSlug || place.name;
    if (syncUrl && slug && slug !== '当前位置') {
      syncCityToUrl(slug, { replace: replaceUrl });
    }
    if (place.name !== '当前位置') {
      saveRecentCity(place.name, place.name);
    }

    renderWeather();
    setLoading(false);
  } catch (err) {
    if (seq !== state.loadSeq) return;
    setLoading(false);
    showError('天气数据获取失败', `${err.message || '网络请求异常，请稍后重试'}。`);
  }
}

// ====== 搜索联想逻辑 ======
function closeSuggestions() {
  state.suggestions = [];
  state.activeSuggestIdx = -1;
  els.suggestList.classList.add('hidden');
  els.suggestList.innerHTML = '';
  els.cityInput.setAttribute('aria-expanded', 'false');
}

function renderSuggestions(list) {
  state.suggestions = list;
  state.activeSuggestIdx = -1;

  if (!list.length) {
    els.suggestList.innerHTML = `<li class="suggest-empty">未找到匹配城市，请尝试完整中文或英文拼写</li>`;
    els.suggestList.classList.remove('hidden');
    els.cityInput.setAttribute('aria-expanded', 'true');
    return;
  }

  els.suggestList.innerHTML = list
    .map((item, idx) => {
      const sub = item.region || item.country || '';
      return `
        <li class="suggest-item" role="option" data-idx="${idx}" aria-selected="false">
          <div class="suggest-main">
            <span class="suggest-name">${escapeHtml(item.name)}</span>
            <span class="suggest-sub">${escapeHtml(sub)}</span>
          </div>
        </li>`;
    })
    .join('');

  els.suggestList.classList.remove('hidden');
  els.cityInput.setAttribute('aria-expanded', 'true');
}

function updateActiveSuggestion(nextIdx) {
  const items = els.suggestList.querySelectorAll('.suggest-item');
  if (!items.length) return;
  const max = items.length - 1;
  if (nextIdx < 0) nextIdx = max;
  if (nextIdx > max) nextIdx = 0;
  state.activeSuggestIdx = nextIdx;
  items.forEach((el, i) => {
    const active = i === nextIdx;
    el.classList.toggle('active', active);
    el.setAttribute('aria-selected', active ? 'true' : 'false');
    if (active) el.scrollIntoView({ block: 'nearest' });
  });
}

function selectSuggestion(idx) {
  const chosen = state.suggestions[idx];
  if (!chosen) return;
  els.cityInput.value = chosen.name;
  els.clearInputBtn.classList.remove('hidden');
  closeSuggestions();
  loadPlaceWeather(chosen, { syncUrl: true, replaceUrl: false, urlSlug: chosen.name });
}

// ====== 一键定位 ======
function handleLocate() {
  if (!('geolocation' in navigator)) {
    showToast('当前浏览器不支持定位功能');
    return;
  }

  els.locateBtn.classList.add('is-locating');
  els.locateBtn.disabled = true;

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const { latitude, longitude } = pos.coords;
        const place = await reverseGeocode(latitude, longitude);
        await loadPlaceWeather(place, {
          syncUrl: place.name !== '当前位置',
          replaceUrl: false,
          urlSlug: place.name
        });
        showToast(`已定位到 ${place.name}`);
      } catch (_) {
        showToast('定位天气加载失败，请重试');
      } finally {
        els.locateBtn.classList.remove('is-locating');
        els.locateBtn.disabled = false;
      }
    },
    (err) => {
      els.locateBtn.classList.remove('is-locating');
      els.locateBtn.disabled = false;
      if (err.code === 1) {
        showToast('您已拒绝定位权限，可直接输入城市名查询');
      } else {
        showToast('暂时无法获取您的位置，请手动搜索城市');
      }
    },
    { timeout: 10000, maximumAge: 300000 }
  );
}

// ====== 事件绑定 ======
function bindEvents() {
  // 表单提交
  els.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.activeSuggestIdx >= 0 && state.suggestions[state.activeSuggestIdx]) {
      selectSuggestion(state.activeSuggestIdx);
      return;
    }
    const val = els.cityInput.value.trim();
    if (!val) {
      showToast('请输入城市或区县名称（支持中文/拼音）');
      els.cityInput.focus();
      return;
    }
    closeSuggestions();
    loadCityByQuery(val, { syncUrl: true, replaceUrl: false });
  });

  // 输入实时联想
  els.cityInput.addEventListener('input', () => {
    const val = els.cityInput.value.trim();
    els.clearInputBtn.classList.toggle('hidden', !val);

    clearTimeout(suggestDebounce);
    if (!val) {
      closeSuggestions();
      return;
    }

    suggestDebounce = setTimeout(async () => {
      const seq = ++state.suggestSeq;
      try {
        const list = await searchCities(val, 6);
        if (seq !== state.suggestSeq) return;
        if (els.cityInput.value.trim() !== val) return;
        renderSuggestions(list);
      } catch (_) {
        // 联想静默忽略瞬时错误
      }
    }, 220);
  });

  // 键盘导航
  els.cityInput.addEventListener('keydown', (e) => {
    if (els.suggestList.classList.contains('hidden')) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      updateActiveSuggestion(state.activeSuggestIdx + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      updateActiveSuggestion(state.activeSuggestIdx - 1);
    } else if (e.key === 'Escape') {
      closeSuggestions();
    }
  });

  // 点击候选项
  els.suggestList.addEventListener('mousedown', (e) => {
    const li = e.target.closest('.suggest-item');
    if (!li) return;
    e.preventDefault();
    selectSuggestion(Number(li.dataset.idx));
  });

  // 点击外部收起联想
  document.addEventListener('click', (e) => {
    if (!els.searchWrap.contains(e.target)) {
      closeSuggestions();
    }
  });

  // 清空输入框
  els.clearInputBtn.addEventListener('click', () => {
    els.cityInput.value = '';
    els.clearInputBtn.classList.add('hidden');
    closeSuggestions();
    els.cityInput.focus();
  });

  // 快捷城市点击
  els.quickChips.addEventListener('click', (e) => {
    const btn = e.target.closest('.city-chip');
    if (!btn) return;
    const city = btn.dataset.city;
    if (city) {
      els.cityInput.value = '';
      els.clearInputBtn.classList.add('hidden');
      loadCityByQuery(city, { syncUrl: true, replaceUrl: false });
    }
  });

  // 品牌首页点击
  els.brandHome.addEventListener('click', (e) => {
    e.preventDefault();
    els.cityInput.value = '';
    els.clearInputBtn.classList.add('hidden');
    loadCityByQuery(DEFAULT_CITY, { syncUrl: true, replaceUrl: false });
  });

  // 单位切换 °C / °F
  els.unitToggleBtn.addEventListener('click', () => {
    state.unit = state.unit === 'C' ? 'F' : 'C';
    els.unitLabel.textContent = `°${state.unit}`;
    try {
      localStorage.setItem(STORAGE_UNIT_KEY, state.unit);
    } catch (_) {}
    renderWeather();
    showToast(`已切换为${state.unit === 'C' ? '摄氏度 (°C)' : '华氏度 (°F)'}`);
  });

  // 一键定位
  els.locateBtn.addEventListener('click', handleLocate);

  // 重试与默认回退
  els.retryBtn.addEventListener('click', () => {
    if (state.lastQuery) {
      loadCityByQuery(state.lastQuery, { syncUrl: true, replaceUrl: true, forceRefresh: true });
    }
  });

  els.fallbackBeijingBtn.addEventListener('click', () => {
    loadCityByQuery(DEFAULT_CITY, { syncUrl: true, replaceUrl: false });
  });

  // 24 小时预报桌面端左右滚动按钮（曲线与卡片同步滚动）
  els.hourlyPrev.addEventListener('click', () => {
    els.hourlyScroll.scrollBy({ left: -264, behavior: 'smooth' });
  });
  els.hourlyNext.addEventListener('click', () => {
    els.hourlyScroll.scrollBy({ left: 264, behavior: 'smooth' });
  });

  // 悬停或点击某小时卡片时，上方曲线对应节点与垂直虚线同步高亮联动
  const setActiveHour = (idx) => {
    els.hourlyChart.querySelectorAll('.chart-node').forEach((n) => {
      n.classList.toggle('is-active', Number(n.dataset.hourIdx) === idx);
    });
    els.hourlyTrack.querySelectorAll('.hour-item').forEach((el) => {
      el.classList.toggle('is-active', Number(el.dataset.hourIdx) === idx);
    });
  };
  els.hourlyTrack.addEventListener('pointerover', (e) => {
    const item = e.target.closest('.hour-item');
    if (item) setActiveHour(Number(item.dataset.hourIdx));
  });
  els.hourlyTrack.addEventListener('pointerleave', () => {
    setActiveHour(0);
  });

  // 浏览器前进/后退同步城市
  window.addEventListener('popstate', () => {
    const city = getCityFromUrl() || DEFAULT_CITY;
    loadCityByQuery(city, { syncUrl: false });
  });

  window.addEventListener('hashchange', () => {
    const city = getCityFromUrl();
    if (city) {
      loadCityByQuery(city, { syncUrl: true, replaceUrl: true });
    }
  });
}

// ====== 初始化启动 ======
function init() {
  els.unitLabel.textContent = `°${state.unit}`;
  renderQuickChips();
  bindEvents();

  const cityFromUrl = getCityFromUrl();
  if (cityFromUrl) {
    // 网址已携带城市名，直接查询且保留当前访问体验
    loadCityByQuery(cityFromUrl, { syncUrl: false });
    return;
  }

  let savedCity = '';
  try {
    savedCity = localStorage.getItem(STORAGE_LAST_CITY_KEY) || '';
  } catch (_) {}

  loadCityByQuery(savedCity || DEFAULT_CITY, { syncUrl: true, replaceUrl: true });
}

init();
