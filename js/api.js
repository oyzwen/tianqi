// 双源天气与空气质量数据模块：
// 1. 中国境内优先通过服务端同源代理 `/api/qweather/*` 调用和风天气（中国气象局 + 生态环境部国标实测）
// 2. 海外城市或和风代理未配置/限流时，自动无缝回退 Open-Meteo（对中国境内采用中国国标 HJ 633-2012 换算 AQI）

import { mapQWeatherIconToWmo, calcChinaAqi } from './weather-codes.js';

const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const AQI_ENDPOINT = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const QWEATHER_PROXY_BASE = '/api/qweather';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 分钟前端内存缓存
const weatherCache = new Map();

// 记录同源和风代理是否可用（未配置时避免每次请求重复探测，10 分钟后再试）
let qweatherDisabledUntil = 0;
// 记录和风多日预报接口（默认 10d，若当前订阅仅支持 7d 则自动切换避免重复试错）
let qweatherDailyPath = '10d';

function toNum(val, fallback = null) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function toLocalIso(isoWithOffset) {
  if (!isoWithOffset || typeof isoWithOffset !== 'string') return '';
  return isoWithOffset.slice(0, 16);
}

function parseHmMinutes(hm) {
  if (!hm || !hm.includes(':')) return null;
  const [h, m] = hm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

async function fetchJsonSafe(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('json')) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 尝试通过同源 Nginx/1Panel 代理调用和风天气（Key 仅存于服务端，不暴露至前端）
 */
async function fetchQWeatherBundle(latitude, longitude) {
  if (typeof window === 'undefined' || location.protocol === 'file:') return null;
  if (Date.now() < qweatherDisabledUntil) return null;

  const lat = Number(latitude).toFixed(2);
  const lon = Number(longitude).toFixed(2);
  const loc = `${lon},${lat}`;

  // 并发拉取：实况、24小时、多日预报、新版空气质量 v1
  const [nowRes, hourlyRes, dailyPrimaryRes, airRes] = await Promise.all([
    fetchJsonSafe(`${QWEATHER_PROXY_BASE}/v7/weather/now?location=${encodeURIComponent(loc)}&lang=zh`),
    fetchJsonSafe(`${QWEATHER_PROXY_BASE}/v7/weather/24h?location=${encodeURIComponent(loc)}&lang=zh`),
    fetchJsonSafe(`${QWEATHER_PROXY_BASE}/v7/weather/${qweatherDailyPath}?location=${encodeURIComponent(loc)}&lang=zh`),
    fetchJsonSafe(`${QWEATHER_PROXY_BASE}/airquality/v1/current/${lat}/${lon}?lang=zh`)
  ]);

  // 核心实况未通，说明代理未配置或配额用尽，短期内熔断并无缝降级 Open-Meteo
  if (!nowRes || nowRes.code !== '200' || !nowRes.now) {
    qweatherDisabledUntil = Date.now() + 10 * 60 * 1000;
    return null;
  }

  // 若 10d 未开通权限，自动降级尝试 7d 并记住，后续不再重复请求 10d
  let dailyRes = dailyPrimaryRes;
  if ((!dailyRes || dailyRes.code !== '200' || !Array.isArray(dailyRes.daily)) && qweatherDailyPath === '10d') {
    const fallback7d = await fetchJsonSafe(`${QWEATHER_PROXY_BASE}/v7/weather/7d?location=${encodeURIComponent(loc)}&lang=zh`);
    if (fallback7d && fallback7d.code === '200' && Array.isArray(fallback7d.daily)) {
      qweatherDailyPath = '7d';
      dailyRes = fallback7d;
    }
  }

  const now = nowRes.now;
  const hourlyList = Array.isArray(hourlyRes?.hourly) ? hourlyRes.hourly : [];
  const dailyList = Array.isArray(dailyRes?.daily) ? dailyRes.daily : [];

  const today = dailyList[0] || {};
  const obsIso = toLocalIso(now.obsTime || nowRes.updateTime);
  const nowIcon = mapQWeatherIconToWmo(now.icon);

  // 结合日出日落判断实时昼夜（若图标本身非专属昼夜图标）
  let isDayNow = nowIcon.isDay;
  if (Number(now.icon) !== 100 && Number(now.icon) !== 150 && Number(now.icon) !== 151 && Number(now.icon) !== 152 && Number(now.icon) !== 153) {
    const nowMin = parseHmMinutes(obsIso.slice(11, 16));
    const srMin = parseHmMinutes(today.sunrise);
    const ssMin = parseHmMinutes(today.sunset);
    if (nowMin !== null && srMin !== null && ssMin !== null) {
      isDayNow = nowMin >= srMin && nowMin < ssMin ? 1 : 0;
    }
  }

  // 构建 24 小时数组（首项用当前实况对齐，确保“现在”最准）
  const srToday = parseHmMinutes(today.sunrise) ?? 420;
  const ssToday = parseHmMinutes(today.sunset) ?? 1080;

  const hTimes = [];
  const hTemps = [];
  const hPops = [];
  const hCodes = [];
  const hTexts = [];
  const hIsDays = [];
  const hUv = [];

  const todayUvMax = toNum(today.uvIndex, null);
  const calcHourlyUv = (isDayFlag, hmMinVal) => {
    if (isDayFlag && todayUvMax !== null && hmMinVal !== null && ssToday > srToday) {
      const progress = Math.sin(Math.PI * Math.min(1, Math.max(0, (hmMinVal - srToday) / (ssToday - srToday))));
      return Number((todayUvMax * Math.pow(progress, 1.35)).toFixed(1));
    }
    return 0;
  };

  // 和风 24h 从下一整点开始，首位补齐当前实况整点，保证与主卡片实况温度 100% 对齐
  const nowHourIso = obsIso ? `${obsIso.slice(0, 13)}:00` : '';
  const firstHourlyIso = hourlyList[0] ? toLocalIso(hourlyList[0].fxTime) : '';
  if (nowHourIso && (!firstHourlyIso || firstHourlyIso.slice(0, 13) !== nowHourIso.slice(0, 13))) {
    const nowHmMin = parseHmMinutes(obsIso.slice(11, 16));
    hTimes.push(nowHourIso);
    hTemps.push(toNum(now.temp, 0));
    hPops.push(toNum(hourlyList[0]?.pop, 0));
    hCodes.push(nowIcon.wmo);
    hTexts.push(now.text || '');
    hIsDays.push(isDayNow);
    hUv.push(calcHourlyUv(isDayNow, nowHmMin));
  }

  for (const h of hourlyList) {
    if (hTimes.length >= 24) break;
    const tIso = toLocalIso(h.fxTime);
    const mapped = mapQWeatherIconToWmo(h.icon);
    const hmMin = parseHmMinutes(tIso.slice(11, 16));
    const isDayH =
      Number(h.icon) === 150 || Number(h.icon) === 151 || Number(h.icon) === 152 || Number(h.icon) === 153
        ? 0
        : Number(h.icon) === 100
          ? 1
          : hmMin !== null
            ? (hmMin >= srToday && hmMin < ssToday ? 1 : 0)
            : 1;

    hTimes.push(tIso);
    hTemps.push(toNum(h.temp, 0));
    hPops.push(toNum(h.pop, 0));
    hCodes.push(mapped.wmo);
    hTexts.push(h.text || '');
    hIsDays.push(isDayH);
    hUv.push(calcHourlyUv(isDayH, hmMin));
  }

  // 构建 10 天（或 7 天）数组
  const dTimes = [];
  const dCodes = [];
  const dTexts = [];
  const dMax = [];
  const dMin = [];
  const dSunrise = [];
  const dSunset = [];
  const dUvMax = [];
  const dPops = [];

  for (const d of dailyList) {
    const mapped = mapQWeatherIconToWmo(d.iconDay);
    const precipMm = toNum(d.precip, 0);
    // 和风 10d 接口返回日降水量 precip(mm)，结合首日逐小时最大降水概率与降水量推算展示概率
    let dayPop = 0;
    if (dTimes.length === 0 && hPops.length > 0) {
      dayPop = Math.max(...hPops.slice(0, 12));
    } else if (precipMm >= 10) {
      dayPop = 85;
    } else if (precipMm >= 2) {
      dayPop = 65;
    } else if (precipMm > 0) {
      dayPop = 40;
    }

    dTimes.push(d.fxDate);
    dCodes.push(mapped.wmo);
    dTexts.push(d.textDay || '');
    dMax.push(toNum(d.tempMax, 0));
    dMin.push(toNum(d.tempMin, 0));
    dSunrise.push(d.sunrise ? `${d.fxDate}T${d.sunrise}` : '');
    dSunset.push(d.sunset ? `${d.fxDate}T${d.sunset}` : '');
    dUvMax.push(toNum(d.uvIndex, null));
    dPops.push(dayPop);
  }

  // 解析和风新版空气质量 v1（优先取中国生态环境部国标 cn-mee）
  let aqiCurrent = null;
  if (airRes && Array.isArray(airRes.indexes) && airRes.indexes.length > 0) {
    const cnIndex =
      airRes.indexes.find((idx) => idx.code === 'cn-mee') ||
      airRes.indexes.find((idx) => idx.code === 'cn-mee-1h') ||
      airRes.indexes[0];
    const pollutants = Array.isArray(airRes.pollutants) ? airRes.pollutants : [];
    const findPol = (code) => {
      const p = pollutants.find((item) => item.code === code);
      return toNum(p?.concentration?.value, null);
    };
    aqiCurrent = {
      us_aqi: toNum(cnIndex?.aqi, null),
      pm2_5: findPol('pm2p5'),
      pm10: findPol('pm10'),
      aqi_standard: cnIndex?.code || 'cn-mee'
    };
  }

  // 若和风空气质量暂缺，静默补充 Open-Meteo 国标换算兜底
  if (!aqiCurrent || aqiCurrent.us_aqi === null) {
    const fallbackAq = await fetchOpenMeteoAqi(latitude, longitude, true);
    if (fallbackAq) aqiCurrent = fallbackAq;
  }

  const visKm = toNum(now.vis, null);

  return {
    provider: '和风天气',
    providerUrl: 'https://www.qweather.com/',
    forecast: {
      timezone: 'Asia/Shanghai',
      timezone_abbreviation: 'CST',
      current: {
        time: obsIso,
        temperature_2m: toNum(now.temp, 0),
        apparent_temperature: toNum(now.feelsLike, toNum(now.temp, 0)),
        relative_humidity_2m: toNum(now.humidity, 0),
        is_day: isDayNow,
        precipitation: toNum(now.precip, 0),
        weather_code: nowIcon.wmo,
        weather_text: now.text || '',
        cloud_cover: toNum(now.cloud, 0),
        pressure_msl: toNum(now.pressure, null),
        visibility: visKm !== null ? visKm * 1000 : null,
        wind_speed_10m: toNum(now.windSpeed, 0),
        wind_direction_10m: toNum(now.wind360, 0)
      },
      hourly: {
        time: hTimes,
        temperature_2m: hTemps,
        precipitation_probability: hPops,
        weather_code: hCodes,
        weather_text: hTexts,
        is_day: hIsDays,
        uv_index: hUv
      },
      daily: {
        time: dTimes,
        weather_code: dCodes,
        weather_text: dTexts,
        temperature_2m_max: dMax,
        temperature_2m_min: dMin,
        sunrise: dSunrise,
        sunset: dSunset,
        uv_index_max: dUvMax,
        precipitation_probability_max: dPops
      }
    },
    airQuality: aqiCurrent ? { current: aqiCurrent } : null,
    fetchedAt: new Date()
  };
}

async function fetchOpenMeteoAqi(latitude, longitude, useChinaStandard = false) {
  const aqiParams = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: [
      'us_aqi',
      'pm2_5',
      'pm10',
      'ozone',
      'nitrogen_dioxide',
      'sulphur_dioxide',
      'carbon_monoxide',
      'alder_pollen',
      'birch_pollen',
      'grass_pollen',
      'mugwort_pollen',
      'olive_pollen',
      'ragweed_pollen'
    ].join(',')
  });

  const data = await fetchJsonSafe(`${AQI_ENDPOINT}?${aqiParams.toString()}`, 8000);
  if (!data?.current) return null;

  const cur = { ...data.current };
  if (useChinaStandard) {
    // 中国境内使用 Open-Meteo 兜底时，按中国国标 HJ 633-2012 换算 AQI，避免美国 EPA 标准虚高
    const cnAqi = calcChinaAqi({
      pm25: cur.pm2_5,
      pm10: cur.pm10,
      o3: cur.ozone,
      no2: cur.nitrogen_dioxide,
      so2: cur.sulphur_dioxide,
      co: cur.carbon_monoxide
    });
    if (cnAqi !== null) {
      cur.us_aqi = cnAqi;
      cur.aqi_standard = 'cn-hj633';
    }
  }
  return cur;
}

async function fetchOpenMeteoBundle(latitude, longitude, isChina = false) {
  const forecastParams = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: 'auto',
    forecast_days: '10',
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'is_day',
      'precipitation',
      'weather_code',
      'cloud_cover',
      'pressure_msl',
      'visibility',
      'wind_speed_10m',
      'wind_direction_10m'
    ].join(','),
    hourly: [
      'temperature_2m',
      'precipitation_probability',
      'weather_code',
      'is_day',
      'uv_index'
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'sunrise',
      'sunset',
      'uv_index_max',
      'precipitation_probability_max'
    ].join(',')
  });

  const [forecastRes, aqiCurrent] = await Promise.all([
    fetch(`${FORECAST_ENDPOINT}?${forecastParams.toString()}`),
    fetchOpenMeteoAqi(latitude, longitude, isChina)
  ]);

  if (!forecastRes.ok) {
    throw new Error(`天气接口响应异常 (${forecastRes.status})`);
  }

  const forecast = await forecastRes.json();

  return {
    provider: 'Open-Meteo',
    providerUrl: 'https://open-meteo.com/',
    forecast,
    airQuality: aqiCurrent ? { current: aqiCurrent } : null,
    fetchedAt: new Date()
  };
}

export async function fetchWeatherBundle(latitude, longitude, { isChina = false, forceRefresh = false } = {}) {
  const cacheKey = `${isChina ? 'cn' : 'gl'}:${Number(latitude).toFixed(2)},${Number(longitude).toFixed(2)}`;
  const cached = weatherCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  let bundle = null;
  if (isChina) {
    bundle = await fetchQWeatherBundle(latitude, longitude);
  }
  if (!bundle) {
    bundle = await fetchOpenMeteoBundle(latitude, longitude, isChina);
  }

  weatherCache.set(cacheKey, { ts: Date.now(), data: bundle });
  return bundle;
}
