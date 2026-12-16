// 网址路由管理：支持 /城市名、/City、/?city=城市名、/#/城市名，并自动兼容根域名与子路径（如 GitHub Pages）

import { normalizeCityQuery } from './city-resolver.js';

const RESERVED_SEGMENTS = new Set(['index.html', '404.html', 'css', 'js', 'data', 'assets', 'favicon.ico']);

// 推断应用基准路径（例如根域名部署为 "/"，GitHub Pages 项目页如 "/tianqi/"）
function detectBasePath() {
  if (location.protocol === 'file:') return '/';

  const baseTag = document.querySelector('base[href]');
  if (baseTag) {
    try {
      const u = new URL(baseTag.getAttribute('href'), location.origin);
      return u.pathname.endsWith('/') ? u.pathname : `${u.pathname}/`;
    } catch (_) {}
  }

  // GitHub Pages 默认子路径形如 /repo-name/...
  if (location.hostname.endsWith('.github.io')) {
    const parts = location.pathname.split('/').filter(Boolean);
    if (parts.length >= 1) {
      return `/${parts[0]}/`;
    }
  }

  return '/';
}

const BASE_PATH = detectBasePath();

function safeDecode(str) {
  try {
    return decodeURIComponent(str);
  } catch (_) {
    return str;
  }
}

/**
 * 从当前浏览器地址读取城市查询词
 * 优先级：?city= / ?q= > #/城市 > 路径 /城市
 */
export function getCityFromUrl() {
  // 1. 查询参数 ?city=北京 或 ?q=beijing
  const params = new URLSearchParams(location.search);
  const queryCity = params.get('city') || params.get('q') || params.get('location');
  if (queryCity && queryCity.trim()) {
    return normalizeCityQuery(queryCity);
  }

  // 2. Hash 路由 #/北京 或 #beijing
  if (location.hash && location.hash.length > 1) {
    const hashRaw = location.hash.replace(/^#\/?/, '').trim();
    if (hashRaw) {
      return normalizeCityQuery(safeDecode(hashRaw));
    }
  }

  // 3. 路径路由 /北京 或 /beijing 或 /tianqi/上海
  if (location.protocol !== 'file:') {
    let relative = location.pathname;
    if (BASE_PATH !== '/' && relative.startsWith(BASE_PATH)) {
      relative = relative.slice(BASE_PATH.length);
    } else {
      relative = relative.replace(/^\/+/, '');
    }

    const segments = relative
      .split('/')
      .map((s) => safeDecode(s).trim())
      .filter(Boolean);

    if (segments.length > 0) {
      const candidate = segments[segments.length - 1];
      if (!RESERVED_SEGMENTS.has(candidate.toLowerCase()) && !candidate.includes('.')) {
        return normalizeCityQuery(candidate);
      }
    }
  }

  return '';
}

/**
 * 构建城市直达链接
 */
export function buildCityUrl(cityName) {
  const slug = String(cityName || '').trim();
  if (!slug) {
    return location.protocol === 'file:' ? location.href.split(/[?#]/)[0] : `${location.origin}${BASE_PATH}`;
  }

  if (location.protocol === 'file:') {
    const cleanFile = location.href.split(/[?#]/)[0];
    return `${cleanFile}?city=${encodeURIComponent(slug)}`;
  }

  const encoded = encodeURIComponent(slug);
  return `${location.origin}${BASE_PATH}${encoded}`;
}

/**
 * 构建更美观的可读展示链接（不显示 %E5%8C%97%E4%BA%AC，直接展示 /北京）
 */
export function buildReadableCityUrl(cityName) {
  const slug = String(cityName || '').trim();
  if (!slug) return location.origin + BASE_PATH;
  if (location.protocol === 'file:') {
    return `?city=${slug}`;
  }
  return `${location.origin}${BASE_PATH}${slug}`;
}

/**
 * 将城市写入浏览器地址栏（不刷新页面）
 */
export function syncCityToUrl(cityName, { replace = false } = {}) {
  const slug = String(cityName || '').trim();
  if (!slug) return;

  try {
    if (location.protocol === 'file:') {
      const nextUrl = `?city=${encodeURIComponent(slug)}`;
      if (replace) {
        history.replaceState({ city: slug }, '', nextUrl);
      } else {
        history.pushState({ city: slug }, '', nextUrl);
      }
      return;
    }

    const nextPath = `${BASE_PATH}${encodeURIComponent(slug)}`;
    const currentFull = `${location.pathname}${location.search}${location.hash}`;
    if (currentFull === nextPath) return;

    if (replace) {
      history.replaceState({ city: slug }, '', nextPath);
    } else {
      history.pushState({ city: slug }, '', nextPath);
    }
  } catch (_) {
    // 某些受限上下文下回退 hash
    location.hash = `#/${encodeURIComponent(slug)}`;
  }
}

export function getBasePath() {
  return BASE_PATH;
}
