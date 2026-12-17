// WMO 天气代码中文映射、主题分类与矢量 SVG 图标

const WMO_MAP = {
  0: { text: '晴朗', icon: 'clear', theme: 'clear' },
  1: { text: '大部晴朗', icon: 'partly-cloudy', theme: 'clear' },
  2: { text: '多云', icon: 'partly-cloudy', theme: 'cloudy' },
  3: { text: '阴天', icon: 'overcast', theme: 'cloudy' },
  45: { text: '有雾', icon: 'fog', theme: 'fog' },
  48: { text: '冻雾', icon: 'fog', theme: 'fog' },
  51: { text: '小毛毛雨', icon: 'rain-1', theme: 'rain' },
  53: { text: '毛毛雨', icon: 'rain-1', theme: 'rain' },
  55: { text: '浓毛毛雨', icon: 'rain-1', theme: 'rain' },
  56: { text: '轻冻毛毛雨', icon: 'sleet', theme: 'snow' },
  57: { text: '冻毛毛雨', icon: 'sleet', theme: 'snow' },
  61: { text: '小雨', icon: 'rain-1', theme: 'rain' },
  63: { text: '中雨', icon: 'rain-2', theme: 'rain' },
  65: { text: '大雨', icon: 'rain-3', theme: 'rain' },
  66: { text: '轻冻雨', icon: 'sleet', theme: 'snow' },
  67: { text: '强冻雨', icon: 'sleet', theme: 'snow' },
  71: { text: '小雪', icon: 'snow-1', theme: 'snow' },
  73: { text: '中雪', icon: 'snow-2', theme: 'snow' },
  75: { text: '大雪', icon: 'snow-3', theme: 'snow' },
  77: { text: '米雪', icon: 'snow-1', theme: 'snow' },
  80: { text: '小阵雨', icon: 'rain-1', theme: 'rain' },
  81: { text: '阵雨', icon: 'rain-2', theme: 'rain' },
  82: { text: '暴雨', icon: 'rain-4', theme: 'rain' },
  85: { text: '小阵雪', icon: 'snow-1', theme: 'snow' },
  86: { text: '暴雪', icon: 'snow-4', theme: 'snow' },
  95: { text: '雷阵雨', icon: 'storm', theme: 'storm' },
  96: { text: '雷阵雨伴冰雹', icon: 'storm-hail', theme: 'storm' },
  99: { text: '强雷暴伴冰雹', icon: 'storm-hail', theme: 'storm' }
};

let svgUid = 0;

function renderSnowflake(cx, cy, r) {
  const dx = r * 0.866;
  const dy = r * 0.5;
  return `<g stroke="#E0F2FE" stroke-width="2.1" stroke-linecap="round">
    <line x1="${cx.toFixed(1)}" y1="${(cy - r).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(cy + r).toFixed(1)}"/>
    <line x1="${(cx - dx).toFixed(1)}" y1="${(cy - dy).toFixed(1)}" x2="${(cx + dx).toFixed(1)}" y2="${(cy + dy).toFixed(1)}"/>
    <line x1="${(cx - dx).toFixed(1)}" y1="${(cy + dy).toFixed(1)}" x2="${(cx + dx).toFixed(1)}" y2="${(cy - dy).toFixed(1)}"/>
  </g>`;
}

export function getWeatherMeta(code, isDay = 1) {
  const item = WMO_MAP[code] || { text: '多云', icon: 'partly-cloudy', theme: 'cloudy' };
  let theme = item.theme;
  if (theme === 'clear') {
    theme = isDay ? 'clear-day' : 'clear-night';
  } else if (theme === 'cloudy') {
    theme = isDay ? 'cloudy-day' : 'cloudy-night';
  }
  return {
    text: item.text,
    iconType: item.icon,
    theme
  };
}

export function getWeatherSvg(code, isDay = 1) {
  const { iconType } = getWeatherMeta(code, isDay);
  const uid = ++svgUid;
  const sunId = `sunGrad-${uid}`;
  const moonId = `moonGrad-${uid}`;
  const cloudId = `cloudGrad-${uid}`;
  const nightCloudId = `nightCloudGrad-${uid}`;
  const darkCloudId = `darkCloudGrad-${uid}`;

  const sun = `
    <circle cx="32" cy="32" r="12" fill="url(#${sunId})" />
    <g stroke="#FDE047" stroke-width="3" stroke-linecap="round">
      <line x1="32" y1="9" x2="32" y2="15"/>
      <line x1="32" y1="49" x2="32" y2="55"/>
      <line x1="9" y1="32" x2="15" y2="32"/>
      <line x1="49" y1="32" x2="55" y2="32"/>
      <line x1="15.7" y1="15.7" x2="20" y2="20"/>
      <line x1="44" y1="44" x2="48.3" y2="48.3"/>
      <line x1="48.3" y1="15.7" x2="44" y2="20"/>
      <line x1="20" y1="44" x2="15.7" y2="48.3"/>
    </g>`;

  const moon = `
    <path d="M40.5 39.2A15.5 15.5 0 0 1 24.8 18a15.5 15.5 0 1 0 21.2 21.2 15.4 15.4 0 0 1-5.5 0Z" fill="url(#${moonId})" />
    <circle cx="44" cy="18" r="2" fill="#E0F2FE" opacity="0.9"/>
    <circle cx="49" cy="24" r="1.4" fill="#E0F2FE" opacity="0.7"/>`;

  const cloud = `
    <path d="M19 46h27a9 9 0 0 0 1.4-17.88A13 13 0 0 0 22.7 24.4 10.5 10.5 0 0 0 19 46Z" fill="url(#${cloudId})" />`;

  const nightCloud = `
    <path d="M19 46h27a9 9 0 0 0 1.4-17.88A13 13 0 0 0 22.7 24.4 10.5 10.5 0 0 0 19 46Z" fill="url(#${nightCloudId})" />`;

  const darkCloud = `
    <path d="M18 41h28a8.5 8.5 0 0 0 1.3-16.9A12.5 12.5 0 0 0 23.4 20.7 10 10 0 0 0 18 41Z" fill="url(#${darkCloudId})" />`;

  const defs = `
    <defs>
      <linearGradient id="${sunId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FEF08A"/>
        <stop offset="100%" stop-color="#F59E0B"/>
      </linearGradient>
      <linearGradient id="${moonId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#F8FAFC"/>
        <stop offset="100%" stop-color="#93C5FD"/>
      </linearGradient>
      <linearGradient id="${cloudId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="100%" stop-color="#CBD5E1"/>
      </linearGradient>
      <linearGradient id="${nightCloudId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#E0F2FE"/>
        <stop offset="100%" stop-color="#93C5FD"/>
      </linearGradient>
      <linearGradient id="${darkCloudId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#F8FAFC"/>
        <stop offset="100%" stop-color="#C4D2E2"/>
      </linearGradient>
    </defs>`;

  let body = '';
  switch (iconType) {
    case 'clear':
      body = isDay ? sun : moon;
      break;
    case 'partly-cloudy':
      body = isDay
        ? `<circle cx="24" cy="24" r="9.5" fill="url(#${sunId})" />
           <g stroke="#FDE047" stroke-width="2.4" stroke-linecap="round">
             <line x1="24" y1="9" x2="24" y2="12"/>
             <line x1="12" y1="24" x2="9" y2="24"/>
             <line x1="15.5" y1="15.5" x2="13.2" y2="13.2"/>
             <line x1="32.5" y1="15.5" x2="34.8" y2="13.2"/>
           </g>
           <path d="M21 47h25a8.5 8.5 0 0 0 1.4-16.88A12 12 0 0 0 24.4 27 9.8 9.8 0 0 0 21 47Z" fill="url(#${cloudId})" />`
        : nightCloud;
      break;
    case 'overcast':
      body = `<path d="M26 36h22a6.5 6.5 0 0 0 1-12.9A9.5 9.5 0 0 0 30.8 20.4 7.5 7.5 0 0 0 26 36Z" fill="#CBD5E1" opacity="0.65"/>${cloud}`;
      break;
    case 'fog':
      body = `${darkCloud}
        <g stroke="#E2E8F0" stroke-width="3" stroke-linecap="round" opacity="0.88">
          <line x1="16" y1="48" x2="46" y2="48"/>
          <line x1="20" y1="54" x2="42" y2="54"/>
        </g>`;
      break;
    case 'rain-1':
      body = `${darkCloud}
        <g stroke="#38BDF8" stroke-width="3" stroke-linecap="round">
          <line x1="33" y1="47" x2="30" y2="55"/>
        </g>`;
      break;
    case 'rain-2':
      body = `${darkCloud}
        <g stroke="#38BDF8" stroke-width="3" stroke-linecap="round">
          <line x1="27" y1="47" x2="24" y2="55"/>
          <line x1="39" y1="47" x2="36" y2="55"/>
        </g>`;
      break;
    case 'rain-3':
      body = `${darkCloud}
        <g stroke="#38BDF8" stroke-width="3" stroke-linecap="round">
          <line x1="23" y1="47" x2="20" y2="55"/>
          <line x1="33" y1="47" x2="30" y2="55"/>
          <line x1="43" y1="47" x2="40" y2="55"/>
        </g>`;
      break;
    case 'rain-4':
      body = `${darkCloud}
        <g stroke="#38BDF8" stroke-width="3" stroke-linecap="round">
          <line x1="20" y1="46" x2="16" y2="56"/>
          <line x1="29" y1="46" x2="25" y2="56"/>
          <line x1="38" y1="46" x2="34" y2="56"/>
          <line x1="47" y1="46" x2="43" y2="56"/>
        </g>`;
      break;
    case 'snow-1':
      body = `${darkCloud}${renderSnowflake(32, 51, 4.8)}`;
      break;
    case 'snow-2':
      body = `${darkCloud}${renderSnowflake(25, 51, 4.3)}${renderSnowflake(39, 51, 4.3)}`;
      break;
    case 'snow-3':
      body = `${darkCloud}${renderSnowflake(20, 50, 3.9)}${renderSnowflake(32, 55, 3.9)}${renderSnowflake(44, 50, 3.9)}`;
      break;
    case 'snow-4':
      body = `${darkCloud}${renderSnowflake(20, 48.5, 3.3)}${renderSnowflake(32, 48.5, 3.3)}${renderSnowflake(44, 48.5, 3.3)}${renderSnowflake(26, 56.5, 3.3)}${renderSnowflake(38, 56.5, 3.3)}`;
      break;
    case 'sleet':
      body = `${darkCloud}
        <line x1="25" y1="47" x2="22" y2="55" stroke="#38BDF8" stroke-width="3" stroke-linecap="round"/>
        ${renderSnowflake(39, 51, 4.3)}`;
      break;
    case 'storm':
      body = `${darkCloud}
        <polygon points="34,42 25,53 31,53 28,61 40,49 34,49" fill="#FACC15"/>
        <line x1="21" y1="47" x2="18" y2="53" stroke="#38BDF8" stroke-width="2.6" stroke-linecap="round"/>
        <line x1="44" y1="47" x2="41" y2="53" stroke="#38BDF8" stroke-width="2.6" stroke-linecap="round"/>`;
      break;
    case 'storm-hail':
      body = `${darkCloud}
        <polygon points="34,42 25,53 31,53 28,61 40,49 34,49" fill="#FACC15"/>
        <circle cx="20" cy="49" r="2.7" fill="#E0F2FE" stroke="#38BDF8" stroke-width="1.2"/>
        <circle cx="17" cy="56" r="2.2" fill="#E0F2FE" stroke="#38BDF8" stroke-width="1.1"/>
        <circle cx="44" cy="49" r="2.7" fill="#E0F2FE" stroke="#38BDF8" stroke-width="1.2"/>
        <circle cx="41" cy="56" r="2.2" fill="#E0F2FE" stroke="#38BDF8" stroke-width="1.1"/>`;
      break;
    default:
      body = cloud;
  }

  return `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">${defs}${body}</svg>`;
}

export function getWindDirection(deg) {
  if (typeof deg !== 'number' || Number.isNaN(deg)) return '微风';
  const dirs = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
  const idx = Math.round(((deg % 360) / 45)) % 8;
  return dirs[idx];
}

export function getWindScale(kmh) {
  if (typeof kmh !== 'number' || Number.isNaN(kmh)) return '--';
  const thresholds = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
  const labels = ['0级 无风', '1级 软风', '2级 轻风', '3级 微风', '4级 和风', '5级 清风', '6级 强风', '7级 疾风', '8级 大风', '9级 烈风', '10级 狂风', '11级 暴风', '12级 飓风'];
  for (let i = 0; i < thresholds.length; i++) {
    if (kmh < thresholds[i]) return labels[i];
  }
  return labels[labels.length - 1];
}

export function getAqiMeta(aqi) {
  if (typeof aqi !== 'number' || Number.isNaN(aqi)) {
    return { label: '暂无', percent: 0, level: 'none' };
  }
  const percent = Math.min(100, Math.max(2, (aqi / 300) * 100));
  if (aqi <= 50) return { label: '优', percent, level: 'good' };
  if (aqi <= 100) return { label: '良', percent, level: 'moderate' };
  if (aqi <= 150) return { label: '轻度', percent, level: 'sensitive' };
  if (aqi <= 200) return { label: '中度', percent, level: 'unhealthy' };
  if (aqi <= 300) return { label: '重度', percent, level: 'very-unhealthy' };
  return { label: '严重', percent, level: 'hazardous' };
}

export function getUvMeta(uv) {
  if (typeof uv !== 'number' || Number.isNaN(uv)) {
    return { label: '暂无', desc: '紫外线暂不可用', percent: 0, alertLevel: 'none' };
  }
  const maxUv = Math.max(0, uv);
  const percent = Math.min(100, Math.max(2, (maxUv / 11) * 100));
  if (uv < 3) return { label: '弱', desc: '无需防护', percent, alertLevel: 'none' };
  if (uv < 6) return { label: '中等', desc: '建议防晒', percent, alertLevel: 'yellow' };
  if (uv < 8) return { label: '强', desc: '注意遮阳', percent, alertLevel: 'orange' };
  if (uv < 11) return { label: '很强', desc: '减少暴晒', percent, alertLevel: 'red' };
  return { label: '极强', desc: '避免暴晒', percent, alertLevel: 'red' };
}

/**
 * 将和风天气（QWeather）图标代码映射为对应的 WMO 代码与昼夜标志
 */
export function mapQWeatherIconToWmo(iconCode) {
  const code = Number(iconCode);
  if (code === 100) return { wmo: 0, isDay: 1 }; // 晴（白）
  if (code === 150) return { wmo: 0, isDay: 0 }; // 晴（夜）
  if (code === 101 || code === 102 || code === 103) return { wmo: 2, isDay: 1 }; // 多云/少云/晴间多云（白）
  if (code === 151 || code === 152 || code === 153) return { wmo: 2, isDay: 0 }; // 多云/少云/晴间多云（夜）
  if (code === 104) return { wmo: 3, isDay: 1 }; // 阴
  // 雨系
  if (code === 300 || code === 305 || code === 309 || code === 350 || code === 399) return { wmo: 61, isDay: 1 }; // 小雨/毛毛雨/阵雨
  if (code === 301 || code === 306 || code === 314 || code === 351) return { wmo: 63, isDay: 1 }; // 中雨/强阵雨
  if (code === 307 || code === 315) return { wmo: 65, isDay: 1 }; // 大雨
  if (code === 308 || code === 310 || code === 311 || code === 312 || code === 316 || code === 317 || code === 318) return { wmo: 82, isDay: 1 }; // 暴雨/大暴雨/特大暴雨
  if (code === 313) return { wmo: 66, isDay: 1 }; // 冻雨
  // 雷暴与冰雹
  if (code === 302 || code === 303) return { wmo: 95, isDay: 1 }; // 雷阵雨
  if (code === 304) return { wmo: 96, isDay: 1 }; // 雷阵雨伴有冰雹
  // 雪与雨夹雪
  if (code === 404 || code === 405 || code === 406 || code === 456) return { wmo: 56, isDay: 1 }; // 雨夹雪/阵雨夹雪
  if (code === 400 || code === 407 || code === 457 || code === 499) return { wmo: 71, isDay: 1 }; // 小雪/阵雪
  if (code === 401 || code === 408) return { wmo: 73, isDay: 1 }; // 中雪
  if (code === 402 || code === 409) return { wmo: 75, isDay: 1 }; // 大雪
  if (code === 403 || code === 410) return { wmo: 86, isDay: 1 }; // 暴雪
  // 雾、霾、沙尘
  if (code >= 500 && code <= 515) return { wmo: 45, isDay: 1 };
  return { wmo: 2, isDay: 1 };
}

/**
 * 按中国国家标准《环境空气质量指数（AQI）技术规定（试行）》（HJ 633-2012）
 * 根据实况污染物浓度（μg/m³，CO 为 mg/m³）计算中国国标 AQI
 */
function calcSubIaq(val, bp) {
  if (typeof val !== 'number' || Number.isNaN(val) || val < 0) return null;
  const iaqi = [0, 50, 100, 150, 200, 300, 400, 500];
  if (val >= bp[bp.length - 1]) return 500;
  for (let i = 0; i < bp.length - 1; i++) {
    if (val >= bp[i] && val <= bp[i + 1]) {
      return ((iaqi[i + 1] - iaqi[i]) / (bp[i + 1] - bp[i])) * (val - bp[i]) + iaqi[i];
    }
  }
  return null;
}

export function calcChinaAqi({ pm25, pm10, o3, no2, so2, co } = {}) {
  const subs = [
    calcSubIaq(pm25, [0, 35, 75, 115, 150, 250, 350, 500]),
    calcSubIaq(pm10, [0, 50, 150, 250, 350, 420, 500, 600]),
    calcSubIaq(o3, [0, 160, 200, 300, 400, 800, 1000, 1200]),
    calcSubIaq(no2, [0, 100, 200, 700, 1200, 2340, 3090, 3840]),
    calcSubIaq(so2, [0, 150, 500, 650, 800, 1600, 2100, 2620]),
    // Open-Meteo CO 单位为 μg/m³，转换为 mg/m³（÷1000）
    calcSubIaq(typeof co === 'number' ? co / 1000 : null, [0, 5, 10, 35, 60, 90, 120, 150])
  ].filter((v) => typeof v === 'number' && !Number.isNaN(v));

  if (!subs.length) return null;
  return Math.round(Math.max(...subs));
}

export function getHumidityMeta(rh) {
  if (typeof rh !== 'number' || Number.isNaN(rh)) return '--';
  if (rh < 30) return '干燥';
  if (rh <= 65) return '舒适';
  if (rh <= 80) return '偏湿';
  return '潮湿';
}

export function getPollenMeta({ airCurrent = {}, weatherCurrent = {}, latitude = 35 } = {}) {
  const pollenTypes = [
    { key: 'alder_pollen', name: '桤木' },
    { key: 'birch_pollen', name: '桦树' },
    { key: 'grass_pollen', name: '禾草' },
    { key: 'mugwort_pollen', name: '艾蒿' },
    { key: 'olive_pollen', name: '橄榄' },
    { key: 'ragweed_pollen', name: '豚草' }
  ];

  const validReadings = pollenTypes
    .map((t) => ({ name: t.name, val: airCurrent?.[t.key] }))
    .filter((t) => typeof t.val === 'number' && !Number.isNaN(t.val));

  // 1. 优先使用实测花粉浓度（Open-Meteo 欧洲监测区域）
  if (validReadings.length > 0) {
    const total = validReadings.reduce((sum, item) => sum + item.val, 0);
    const dominant = [...validReadings].sort((a, b) => b.val - a.val)[0];
    const percent = Math.min(100, Math.max(4, (total / 150) * 100));

    let tag = '极低';
    let alertLevel = 'none';
    let advice = '花粉极低，放心外出';
    if (total >= 120) {
      tag = '很高';
      alertLevel = 'red';
      advice = `${dominant.name}极高，减少外出`;
    } else if (total >= 60) {
      tag = '高';
      alertLevel = 'orange';
      advice = `${dominant.name}为主，戴好口罩`;
    } else if (total >= 20) {
      tag = '中';
      alertLevel = 'yellow';
      advice = `${dominant.name}为主，注意防护`;
    } else if (total >= 5) {
      tag = '低';
      advice = '少量飘散，影响较小';
    }

    return {
      tag,
      alertLevel,
      value: Math.round(total),
      unit: '粒/m³',
      percent,
      desc: advice
    };
  }

  // 2. 非实测区域：依据当地季节、纬度与实时温湿度/风速/降水综合评估花粉扩散等级（1-5级）
  const timeStr = weatherCurrent.time || '';
  const month = Number(timeStr.slice(5, 7)) || new Date().getMonth() + 1;
  const absLat = Math.abs(Number(latitude) || 35);
  const isSouth = Number(latitude) < 0;
  // 将南半球月份平移 6 个月，统一按北半球物候周期计算
  const seasonMonth = isSouth ? ((month + 5) % 12) + 1 : month;

  let seasonFactor = 0.25;
  if (absLat < 23.5) {
    // 热带/亚热带全年均有一定花期
    seasonFactor = 0.55;
  } else if (seasonMonth >= 3 && seasonMonth <= 5) {
    // 春季树木花粉高发期
    seasonFactor = 0.92;
  } else if (seasonMonth >= 8 && seasonMonth <= 10) {
    // 秋季草本/蒿属花粉高发期
    seasonFactor = 0.78;
  } else if (seasonMonth === 6 || seasonMonth === 7) {
    // 夏季禾草期
    seasonFactor = 0.52;
  } else {
    // 冬季低温休眠期
    seasonFactor = 0.12;
  }

  const temp = typeof weatherCurrent.temperature_2m === 'number' ? weatherCurrent.temperature_2m : 15;
  const rh = typeof weatherCurrent.relative_humidity_2m === 'number' ? weatherCurrent.relative_humidity_2m : 50;
  const wind = typeof weatherCurrent.wind_speed_10m === 'number' ? weatherCurrent.wind_speed_10m : 10;
  const precip = typeof weatherCurrent.precipitation === 'number' ? weatherCurrent.precipitation : 0;

  // 温度因子：低于 4°C 显著抑制，14~28°C 最活跃
  let tempFactor = 0.15;
  if (temp >= 14 && temp <= 28) tempFactor = 1.0;
  else if (temp > 28) tempFactor = 0.75;
  else if (temp >= 8) tempFactor = 0.6;
  else if (temp >= 4) tempFactor = 0.32;

  // 湿度因子：干燥更易飘散，高湿抑制
  let rhFactor = 0.65;
  if (rh < 45) rhFactor = 1.0;
  else if (rh <= 65) rhFactor = 0.75;
  else if (rh <= 80) rhFactor = 0.4;
  else rhFactor = 0.18;

  // 风速因子：适度风力促进扩散
  let windFactor = 0.5;
  if (wind >= 8 && wind <= 28) windFactor = 1.0;
  else if (wind > 28) windFactor = 0.85;
  else if (wind >= 4) windFactor = 0.7;

  // 降水冲刷因子
  const precipFactor = precip >= 1 ? 0.15 : precip > 0 ? 0.45 : 1.0;

  const rawScore = seasonFactor * (0.42 * tempFactor + 0.33 * rhFactor + 0.25 * windFactor) * precipFactor * 100;
  const score = Math.round(Math.min(100, Math.max(4, rawScore)));

  let level = 1;
  let tag = '极低';
  let alertLevel = 'none';
  let desc = '花粉极低，放心外出';
  if (score >= 76) {
    level = 5;
    tag = '很高';
    alertLevel = 'red';
    desc = '极易过敏，减少外出';
  } else if (score >= 56) {
    level = 4;
    tag = '高';
    alertLevel = 'orange';
    desc = '易过敏，外出戴口罩';
  } else if (score >= 36) {
    level = 3;
    tag = '中';
    alertLevel = 'yellow';
    desc = '敏感人群注意防护';
  } else if (score >= 18) {
    level = 2;
    tag = '低';
    desc = '不易过敏，适宜户外';
  }

  return {
    tag,
    alertLevel,
    value: `${level}`,
    unit: '级 · 气象评估',
    shortValue: `${level}级`,
    percent: score,
    desc
  };
}
