// Open-Meteo 天气预报与空气质量数据获取模块（含内存缓存）

const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
const AQI_ENDPOINT = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 分钟缓存
const weatherCache = new Map();

export async function fetchWeatherBundle(latitude, longitude, { forceRefresh = false } = {}) {
  const cacheKey = `${Number(latitude).toFixed(3)},${Number(longitude).toFixed(3)}`;
  const cached = weatherCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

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

  const aqiParams = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: [
      'us_aqi',
      'pm2_5',
      'pm10',
      'alder_pollen',
      'birch_pollen',
      'grass_pollen',
      'mugwort_pollen',
      'olive_pollen',
      'ragweed_pollen'
    ].join(',')
  });

  const [forecastRes, aqiRes] = await Promise.all([
    fetch(`${FORECAST_ENDPOINT}?${forecastParams.toString()}`),
    fetch(`${AQI_ENDPOINT}?${aqiParams.toString()}`).catch(() => null)
  ]);

  if (!forecastRes.ok) {
    throw new Error(`天气接口响应异常 (${forecastRes.status})`);
  }

  const forecast = await forecastRes.json();
  let airQuality = null;
  if (aqiRes && aqiRes.ok) {
    try {
      airQuality = await aqiRes.json();
    } catch (_) {
      airQuality = null;
    }
  }

  const bundle = {
    forecast,
    airQuality,
    fetchedAt: new Date()
  };

  weatherCache.set(cacheKey, { ts: Date.now(), data: bundle });
  return bundle;
}
