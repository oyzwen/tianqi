// 中英文全球城市 + 中国全量省市区县（3100+ 县级行政区）智能解析引擎

const GEO_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';

// 常见国际与中文大中城市标准映射，确保国际城市中英文输入 100% 精准
const CITY_ALIASES = [
  { zh: '北京', en: 'Beijing', cc: 'CN', aliases: ['beijing', 'peking', '北京', '北京市'] },
  { zh: '上海', en: 'Shanghai', cc: 'CN', aliases: ['shanghai', '上海', '上海市'] },
  { zh: '广州', en: 'Guangzhou', cc: 'CN', aliases: ['guangzhou', 'canton', '广州', '广州市'] },
  { zh: '深圳', en: 'Shenzhen', cc: 'CN', aliases: ['shenzhen', '深圳', '深圳市'] },
  { zh: '杭州', en: 'Hangzhou', cc: 'CN', aliases: ['hangzhou', '杭州', '杭州市'] },
  { zh: '成都', en: 'Chengdu', cc: 'CN', aliases: ['chengdu', '成都', '成都市'] },
  { zh: '重庆', en: 'Chongqing', cc: 'CN', aliases: ['chongqing', '重庆', '重庆市'] },
  { zh: '武汉', en: 'Wuhan', cc: 'CN', aliases: ['wuhan', '武汉', '武汉市'] },
  { zh: '西安', en: 'Xian', cc: 'CN', aliases: ['xian', "xi'an", '西安', '西安市'] },
  { zh: '南京', en: 'Nanjing', cc: 'CN', aliases: ['nanjing', '南京', '南京市'] },
  { zh: '苏州', en: 'Suzhou', cc: 'CN', aliases: ['suzhou', '苏州', '苏州市'] },
  { zh: '天津', en: 'Tianjin', cc: 'CN', aliases: ['tianjin', '天津', '天津市'] },
  { zh: '长沙', en: 'Changsha', cc: 'CN', aliases: ['changsha', '长沙', '长沙市'] },
  { zh: '青岛', en: 'Qingdao', cc: 'CN', aliases: ['qingdao', '青岛', '青岛市'] },
  { zh: '厦门', en: 'Xiamen', cc: 'CN', aliases: ['xiamen', '厦门', '厦门市'] },
  { zh: '大连', en: 'Dalian', cc: 'CN', aliases: ['dalian', '大连', '大连市'] },
  { zh: '哈尔滨', en: 'Harbin', cc: 'CN', aliases: ['harbin', 'haerbin', '哈尔滨', '哈尔滨市'] },
  { zh: '昆明', en: 'Kunming', cc: 'CN', aliases: ['kunming', '昆明', '昆明市'] },
  { zh: '三亚', en: 'Sanya', cc: 'CN', aliases: ['sanya', '三亚', '三亚市'] },
  { zh: '海口', en: 'Haikou', cc: 'CN', aliases: ['haikou', '海口', '海口市'] },
  { zh: '郑州', en: 'Zhengzhou', cc: 'CN', aliases: ['zhengzhou', '郑州', '郑州市'] },
  { zh: '济南', en: 'Jinan', cc: 'CN', aliases: ['jinan', '济南', '济南市'] },
  { zh: '沈阳', en: 'Shenyang', cc: 'CN', aliases: ['shenyang', '沈阳', '沈阳市'] },
  { zh: '福州', en: 'Fuzhou', cc: 'CN', aliases: ['fuzhou', '福州', '福州市'] },
  { zh: '合肥', en: 'Hefei', cc: 'CN', aliases: ['hefei', '合肥', '合肥市'] },
  { zh: '拉萨', en: 'Lhasa', cc: 'CN', aliases: ['lhasa', 'lasa', '拉萨', '拉萨市'] },
  { zh: '乌鲁木齐', en: 'Urumqi', cc: 'CN', aliases: ['urumqi', 'wulumuqi', '乌鲁木齐', '乌鲁木齐市'] },
  { zh: '呼和浩特', en: 'Hohhot', cc: 'CN', aliases: ['hohhot', 'huhehaote', '呼和浩特', '呼和浩特市'] },
  { zh: '香格里拉市', en: 'Shangri-La', cc: 'CN', aliases: ['shangri la', 'shangrila', '香格里拉', '香格里拉市'] },
  { zh: '香港', en: 'Hong Kong', cc: 'HK', aliases: ['hong kong', 'hongkong', 'xianggang', 'hk', '香港', '香港特别行政区'] },
  { zh: '澳门', en: 'Macau', cc: 'MO', aliases: ['macau', 'macao', 'aomen', '澳门', '澳门特别行政区'] },
  { zh: '台北', en: 'Taipei', cc: 'TW', aliases: ['taipei', 'taibei', '台北', '台北市', '臺北'] },
  { zh: '高雄', en: 'Kaohsiung', cc: 'TW', aliases: ['kaohsiung', 'gaoxiong', '高雄', '高雄市'] },
  { zh: '台中', en: 'Taichung', cc: 'TW', aliases: ['taichung', 'taizhong', '台中', '台中市', '臺中'] },

  // 热门国际城市（同时支持英文与中文拼音）
  { zh: '东京', en: 'Tokyo', cc: 'JP', aliases: ['tokyo', 'dongjing', '东京', '東京', '东京都'] },
  { zh: '大阪', en: 'Osaka', cc: 'JP', aliases: ['osaka', 'daban', '大阪', '大阪市'] },
  { zh: '京都', en: 'Kyoto', cc: 'JP', aliases: ['kyoto', 'jingdu', '京都', '京都市'] },
  { zh: '札幌', en: 'Sapporo', cc: 'JP', aliases: ['sapporo', 'zhahuang', '札幌'] },
  { zh: '福冈', en: 'Fukuoka', cc: 'JP', aliases: ['fukuoka', 'fugang', '福冈', '福岡'] },
  { zh: '首尔', en: 'Seoul', cc: 'KR', aliases: ['seoul', 'shouer', '首尔', '汉城'] },
  { zh: '釜山', en: 'Busan', cc: 'KR', aliases: ['busan', 'fushan', '釜山'] },
  { zh: '济州', en: 'Jeju', cc: 'KR', aliases: ['jeju', 'jizhou', 'jizhoudao', '济州', '济州岛'] },
  { zh: '新加坡', en: 'Singapore', cc: 'SG', aliases: ['singapore', 'xinjiapo', '新加坡', '星洲'] },
  { zh: '曼谷', en: 'Bangkok', cc: 'TH', aliases: ['bangkok', 'mangu', '曼谷'] },
  { zh: '清迈', en: 'Chiang Mai', cc: 'TH', aliases: ['chiang mai', 'qingmai', '清迈'] },
  { zh: '吉隆坡', en: 'Kuala Lumpur', cc: 'MY', aliases: ['kuala lumpur', 'jilongpo', '吉隆坡'] },
  { zh: '河内', en: 'Hanoi', cc: 'VN', aliases: ['hanoi', 'henei', '河内'] },
  { zh: '胡志明市', en: 'Ho Chi Minh City', cc: 'VN', aliases: ['ho chi minh', 'ho chi minh city', 'saigon', 'huzhiming', 'huzhimingshi', '胡志明', '胡志明市', '西贡'] },
  { zh: '雅加达', en: 'Jakarta', cc: 'ID', aliases: ['jakarta', 'yajiada', '雅加达'] },
  { zh: '巴厘岛', en: 'Denpasar', cc: 'ID', aliases: ['balidao', 'denpasar', '巴厘岛'] },
  { zh: '马尼拉', en: 'Manila', cc: 'PH', aliases: ['manila', 'manila', '马尼拉'] },
  { zh: '新德里', en: 'New Delhi', cc: 'IN', aliases: ['new delhi', 'delhi', 'xindeli', 'deli', '新德里', '德里'] },
  { zh: '孟买', en: 'Mumbai', cc: 'IN', aliases: ['mumbai', 'bombay', 'mengmai', '孟买'] },
  { zh: '迪拜', en: 'Dubai', cc: 'AE', aliases: ['dubai', 'dibai', '迪拜'] },
  { zh: '伊斯坦布尔', en: 'Istanbul', cc: 'TR', aliases: ['istanbul', 'yisitanbuer', '伊斯坦布尔'] },

  { zh: '伦敦', en: 'London', cc: 'GB', aliases: ['london', 'lundun', '伦敦'] },
  { zh: '爱丁堡', en: 'Edinburgh', cc: 'GB', aliases: ['edinburgh', 'aidingbao', '爱丁堡'] },
  { zh: '曼彻斯特', en: 'Manchester', cc: 'GB', aliases: ['manchester', 'manchesite', '曼彻斯特'] },
  { zh: '巴黎', en: 'Paris', cc: 'FR', aliases: ['paris', 'bali', '巴黎'] },
  { zh: '柏林', en: 'Berlin', cc: 'DE', aliases: ['berlin', 'bolin', '柏林'] },
  { zh: '慕尼黑', en: 'Munich', cc: 'DE', aliases: ['munich', 'munihei', '慕尼黑'] },
  { zh: '法兰克福', en: 'Frankfurt', cc: 'DE', aliases: ['frankfurt', 'falankefu', '法兰克福'] },
  { zh: '罗马', en: 'Rome', cc: 'IT', aliases: ['rome', 'roma', 'luoma', '罗马'] },
  { zh: '米兰', en: 'Milan', cc: 'IT', aliases: ['milan', 'milano', '米兰'] },
  { zh: '威尼斯', en: 'Venice', cc: 'IT', aliases: ['venice', 'weinisi', '威尼斯'] },
  { zh: '马德里', en: 'Madrid', cc: 'ES', aliases: ['madrid', 'madeli', '马德里'] },
  { zh: '巴塞罗那', en: 'Barcelona', cc: 'ES', aliases: ['barcelona', 'basailuona', '巴塞罗那'] },
  { zh: '阿姆斯特丹', en: 'Amsterdam', cc: 'NL', aliases: ['amsterdam', 'amusitedan', '阿姆斯特丹'] },
  { zh: '苏黎世', en: 'Zurich', cc: 'CH', aliases: ['zurich', 'sulishi', '苏黎世'] },
  { zh: '日内瓦', en: 'Geneva', cc: 'CH', aliases: ['geneva', 'rineiwa', '日内瓦'] },
  { zh: '维也纳', en: 'Vienna', cc: 'AT', aliases: ['vienna', 'weiyena', '维也纳'] },
  { zh: '布拉格', en: 'Prague', cc: 'CZ', aliases: ['prague', 'bulage', '布拉格'] },
  { zh: '雅典', en: 'Athens', cc: 'GR', aliases: ['athens', 'yadian', '雅典'] },
  { zh: '里斯本', en: 'Lisbon', cc: 'PT', aliases: ['lisbon', 'lisiben', '里斯本'] },
  { zh: '斯德哥尔摩', en: 'Stockholm', cc: 'SE', aliases: ['stockholm', 'sidegeermo', '斯德哥尔摩'] },
  { zh: '哥本哈根', en: 'Copenhagen', cc: 'DK', aliases: ['copenhagen', 'gebenhagen', '哥本哈根'] },
  { zh: '赫尔辛基', en: 'Helsinki', cc: 'FI', aliases: ['helsinki', 'heerxinji', '赫尔辛基'] },
  { zh: '莫斯科', en: 'Moscow', cc: 'RU', aliases: ['moscow', 'mosike', '莫斯科'] },
  { zh: '圣彼得堡', en: 'Saint Petersburg', cc: 'RU', aliases: ['saint petersburg', 'st petersburg', 'shengbidebao', '圣彼得堡'] },

  { zh: '纽约', en: 'New York', cc: 'US', aliases: ['new york', 'nyc', 'new york city', 'niuyue', '纽约', '紐約', '纽约市'] },
  { zh: '洛杉矶', en: 'Los Angeles', cc: 'US', aliases: ['los angeles', 'la', 'luoshanji', '洛杉矶'] },
  { zh: '旧金山', en: 'San Francisco', cc: 'US', aliases: ['san francisco', 'sf', 'jiujinshan', '旧金山', '三藩市'] },
  { zh: '西雅图', en: 'Seattle', cc: 'US', aliases: ['seattle', 'xiyatu', '西雅图'] },
  { zh: '芝加哥', en: 'Chicago', cc: 'US', aliases: ['chicago', 'zhijiage', '芝加哥'] },
  { zh: '波士顿', en: 'Boston', cc: 'US', aliases: ['boston', 'boshidun', '波士顿'] },
  { zh: '华盛顿', en: 'Washington', cc: 'US', aliases: ['washington', 'washington dc', 'huashengdun', '华盛顿'] },
  { zh: '迈阿密', en: 'Miami', cc: 'US', aliases: ['miami', 'maiami', '迈阿密'] },
  { zh: '拉斯维加斯', en: 'Las Vegas', cc: 'US', aliases: ['las vegas', 'lasiweijiasi', '拉斯维加斯'] },
  { zh: '休斯顿', en: 'Houston', cc: 'US', aliases: ['houston', 'xiusidun', '休斯顿'] },
  { zh: '多伦多', en: 'Toronto', cc: 'CA', aliases: ['toronto', 'duolunduo', '多伦多'] },
  { zh: '温哥华', en: 'Vancouver', cc: 'CA', aliases: ['vancouver', 'wengehua', '温哥华'] },
  { zh: '蒙特利尔', en: 'Montreal', cc: 'CA', aliases: ['montreal', 'mengtelier', '蒙特利尔'] },
  { zh: '墨西哥城', en: 'Mexico City', cc: 'MX', aliases: ['mexico city', 'moxigecheng', '墨西哥城'] },
  { zh: '圣保罗', en: 'Sao Paulo', cc: 'BR', aliases: ['sao paulo', 'shengbaoluo', '圣保罗'] },
  { zh: '里约热内卢', en: 'Rio de Janeiro', cc: 'BR', aliases: ['rio de janeiro', 'rio', 'liyuereneilu', 'liyue', '里约热内卢', '里约'] },
  { zh: '布宜诺斯艾利斯', en: 'Buenos Aires', cc: 'AR', aliases: ['buenos aires', 'buyinuosiailisi', '布宜诺斯艾利斯'] },

  { zh: '悉尼', en: 'Sydney', cc: 'AU', aliases: ['sydney', 'xini', '悉尼'] },
  { zh: '墨尔本', en: 'Melbourne', cc: 'AU', aliases: ['melbourne', 'moerben', '墨尔本'] },
  { zh: '布里斯班', en: 'Brisbane', cc: 'AU', aliases: ['brisbane', 'bulisiban', '布里斯班'] },
  { zh: '奥克兰', en: 'Auckland', cc: 'NZ', aliases: ['auckland', 'aokelan', '奥克兰'] },
  { zh: '开罗', en: 'Cairo', cc: 'EG', aliases: ['cairo', 'kailuo', '开罗'] },
  { zh: '开普敦', en: 'Cape Town', cc: 'ZA', aliases: ['cape town', 'kaipudun', '开普敦'] }
];

const ALIAS_INDEX = new Map();
for (const entry of CITY_ALIASES) {
  for (const a of entry.aliases) {
    ALIAS_INDEX.set(a.toLowerCase(), entry);
  }
}

export const HOT_CITIES = [
  { label: '北京', query: '北京' },
  { label: '上海', query: '上海' },
  { label: '重庆', query: '重庆' },
  { label: '广州', query: '广州' },
  { label: '深圳', query: '深圳' },
  { label: '成都', query: '成都' },
  { label: '杭州', query: '杭州' },
  { label: '西安', query: '西安' },
  { label: '武汉', query: '武汉' },
  { label: '长沙', query: '长沙' },
  { label: '香港', query: '香港' },
  { label: '纽约', query: '纽约' },
  { label: '巴黎', query: '巴黎' },
  { label: '伦敦', query: '伦敦' },
  { label: '东京', query: '东京' },
  { label: '首尔', query: '首尔' },
  { label: '柏林', query: '柏林' },
  { label: '新加坡', query: '新加坡' }
];

// ====== 中国全国省市区县本地坐标索引（懒加载缓存） ======
let cnRegionPromise = null;

function stripChineseSuffix(text) {
  if (!text || !/[\u4e00-\u9fa5]/.test(text) || text.length <= 2) return text;
  return text.replace(/(特别行政区|自治区|自治州|自治县|自治旗|新区|林区|特区|地区|盟|旗|市|省|县|区)$/, '');
}

function stripPinyinSuffix(py) {
  return py
    .replace(/(tebiexingzhengqu|zizhiqu|zizhizhou|zizhixian|zizhiqi|xinqu|linqu|tequ|diqu|shi|xian|qu|qi|meng|zhou|sheng)$/, '')
    .trim();
}

async function loadCnRegions() {
  if (cnRegionPromise) return cnRegionPromise;

  cnRegionPromise = (async () => {
    try {
      const dataUrl = new URL('../data/cn-regions.json', import.meta.url);
      let raw;
      if (typeof window === 'undefined' && dataUrl.protocol === 'file:') {
        const fs = await import('fs');
        raw = JSON.parse(fs.readFileSync(dataUrl, 'utf8'));
      } else {
        const res = await fetch(dataUrl);
        if (!res.ok) return [];
        raw = await res.json();
      }

      const provinces = raw.p || [];
      const cities = raw.c || [];
      const rows = raw.r || [];

      // 构建地级市名称到拼音的映射，支持“市+县”拼音组合查询（如 lanzhouyuzhong、suzhoukunshan、beijingchaoyang）
      const cityPyMap = new Map();
      for (const row of rows) {
        if (row[6] === 1) {
          cityPyMap.set(cities[row[3]], String(row[1] || '').toLowerCase());
        }
      }

      return rows.map((row) => {
        const [fullName, pyShort, pIdx, cIdx, lat, lon, level] = row;
        const prov = provinces[pIdx] || '';
        const city = cities[cIdx] || '';
        const shortName = stripChineseSuffix(fullName);
        const provShort = stripChineseSuffix(prov);
        const cityShort = stripChineseSuffix(city);
        const py = String(pyShort || '').toLowerCase();
        const cityPy = cityPyMap.get(city) || '';

        // 地级市/直辖市本级展示简称（如“北京”“兰州”），县级市/县/区/旗保留完整行政名（如“昆山市”“榆中县”“浦东新区”）
        const displayName = level === 1 ? shortName : fullName;

        let regionParts;
        if (level === 1) {
          // 直辖市只显示“中国”，地级市显示“甘肃省 · 中国”
          regionParts = prov === fullName ? ['中国'] : [prov, '中国'];
        } else if (city === prov || city === fullName) {
          // 直辖市区县或省直辖县级市：如“上海市 · 中国”、“湖北省 · 中国”
          regionParts = [prov, '中国'];
        } else {
          // 普通县级市/县/旗/区：如“苏州市 · 江苏省”、“兰州市 · 甘肃省”
          regionParts = [city, prov];
        }

        const region = [...new Set(regionParts.filter(Boolean))].join(' · ');

        // 供组合搜索（如“苏州昆山”“兰州榆中”“甘肃榆中县”）
        const comboKeys = [
          `${cityShort}${shortName}`,
          `${cityShort}${fullName}`,
          `${provShort}${shortName}`,
          `${provShort}${fullName}`,
          `${city}${fullName}`
        ];

        const pyCombo = cityPy && cityPy !== py ? `${cityPy}${py}` : '';

        return {
          fullName,
          shortName,
          displayName,
          pyShort: py,
          pyCombo,
          prov,
          provShort,
          city,
          cityShort,
          region,
          lat,
          lon,
          level,
          comboKeys
        };
      });
    } catch (_) {
      return [];
    }
  })();

  return cnRegionPromise;
}

function toCnPlace(item) {
  return {
    id: `cn:${item.prov}:${item.city}:${item.fullName}`,
    name: item.displayName,
    rawName: item.fullName,
    englishHint: item.pyShort,
    region: item.region,
    country: '中国',
    countryCode: 'CN',
    latitude: item.lat,
    longitude: item.lon,
    timezone: 'Asia/Shanghai',
    isCnLocal: true,
    level: item.level
  };
}

/**
 * 在中国 3100+ 省市区县库中高速检索（支持中文全称、简称、省市+区县组合、撤县设市旧后缀、英文/拼音）
 */
async function searchCnRegions(cleaned, limit = 8) {
  const list = await loadCnRegions();
  if (!list.length) return [];

  const hasZh = /[\u4e00-\u9fa5]/.test(cleaned);
  const noSpace = cleaned.replace(/\s+/g, '');
  const lowerNoSpace = noSpace.toLowerCase();

  // 如果输入的是明确的海外别名（如 Tokyo / 东京 / New York / 纽约 / Hong Kong / 香港 / Taipei / 台北），不强行匹配中国内地区县
  const aliasHit = ALIAS_INDEX.get(cleaned.toLowerCase()) || ALIAS_INDEX.get(stripChineseSuffix(cleaned).toLowerCase());
  if (aliasHit && aliasHit.cc !== 'CN') {
    return [];
  }

  const scored = [];

  if (hasZh) {
    const stripped = stripChineseSuffix(noSpace);
    const hasExplicitCountySuffix = /(县|区|旗|盟|自治县|自治旗|林区|新区|特区)$/.test(noSpace);

    for (const item of list) {
      let score = 0;

      if (item.fullName === noSpace) {
        // 完全命中全称（如“榆中县”“昆山市”“北京市”）
        score = item.level === 1 ? 1200 : 1180;
      } else if (item.shortName === noSpace) {
        // 完全命中简称（如“昆山”“阳朔”“榆中”“北京”）
        score = item.level === 1 ? 1150 : 1080;
      } else if (item.comboKeys.includes(noSpace)) {
        // 精准命中组合查询（如“苏州昆山”“兰州榆中”“北京朝阳”）
        score = 1190;
      } else if (stripped && stripped !== noSpace && (item.shortName === stripped || item.fullName === stripped)) {
        // 去后缀后精确命中（如输入“腾冲县”命中“腾冲市”，输入“北京市”命中“北京”）
        if (hasExplicitCountySuffix && item.level === 1) {
          score = 860;
        } else {
          score = item.level === 1 ? 1060 : 1040;
        }
      } else if (item.fullName.startsWith(noSpace) || item.shortName.startsWith(noSpace)) {
        // 前缀联想（如输入“昆”匹配“昆山市”“昆明”）
        score = item.level === 1 ? 760 : 720;
      } else if (noSpace.length >= 2 && item.comboKeys.some((k) => k.startsWith(noSpace))) {
        score = 700;
      } else if (noSpace.length >= 2 && item.fullName.includes(noSpace)) {
        score = item.level === 1 ? 580 : 540;
      }

      if (score > 0) {
        // 同分时：地级市优先于县级市，县级市优先于市辖区/同名县
        if (item.level === 1) score += 15;
        else if (item.fullName.endsWith('市')) score += 8;
        else if (item.fullName.endsWith('县') || item.fullName.endsWith('旗')) score += 4;
        scored.push({ item, score });
      }
    }
  } else {
    // 汉语拼音查询（支持全拼 kunshan、带空格 kun shan、带后缀 yuzhongxian/pudongxinqu、市县组合 lanzhouyuzhong）
    const pyClean = lowerNoSpace.replace(/[^a-z0-9]/g, '');
    if (pyClean.length < 2) return [];
    const pyStripped = stripPinyinSuffix(pyClean);

    for (const item of list) {
      if (!item.pyShort) continue;
      let score = 0;

      if (item.pyShort === pyClean) {
        score = item.level === 1 ? 1120 : 1050;
      } else if (item.pyCombo && (item.pyCombo === pyClean || item.pyCombo === pyStripped)) {
        // 精准命中市+区县拼音组合（如 lanzhouyuzhong、suzhoukunshan、beijingchaoyang）
        score = 1190;
      } else if (pyStripped.length >= 2 && pyStripped !== pyClean && item.pyShort === pyStripped) {
        // 带行政后缀拼音（如 kunshanshi / yuzhongxian / yuzhongqu / pudongxinqu / zhungeerqi）
        score = item.level === 1 ? 1020 : 1000;
        if (pyClean.endsWith('xian') && item.fullName.endsWith('县')) score += 30;
        else if ((pyClean.endsWith('xinqu') || pyClean.endsWith('qu')) && item.fullName.endsWith('区')) score += 30;
        else if (pyClean.endsWith('shi') && item.fullName.endsWith('市')) score += 30;
        else if (pyClean.endsWith('qi') && item.fullName.endsWith('旗')) score += 30;
        else if (pyClean.endsWith('linqu') && item.fullName.endsWith('林区')) score += 30;
      } else if (pyClean.length >= 3 && (item.pyShort.startsWith(pyClean) || (item.pyCombo && item.pyCombo.startsWith(pyClean)))) {
        score = item.level === 1 ? 680 : 620;
      }

      if (score > 0) {
        if (item.level === 1) score += 15;
        else if (item.fullName.endsWith('市')) score += 8;
        scored.push({ item, score });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score || a.item.fullName.length - b.item.fullName.length);
  return scored.slice(0, limit).map((s) => ({ place: toCnPlace(s.item), score: s.score }));
}

// 规范化用户或网址输入的城市名
export function normalizeCityQuery(raw) {
  if (!raw) return '';
  return String(raw)
    .trim()
    .replace(/[-_+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchGeocoding(name, language = 'zh', count = 10) {
  const url = `${GEO_ENDPOINT}?name=${encodeURIComponent(name)}&count=${count}&language=${language}&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`地理编码服务响应异常 (${res.status})`);
  }
  const data = await res.json();
  return Array.isArray(data.results) ? data.results : [];
}

function scorePlace(item, preferredCc) {
  let score = Number(item.population || 0);
  if (item.feature_code === 'PPLC') score += 50_000_000;
  else if (item.feature_code === 'PPLA') score += 15_000_000;
  else if (item.feature_code === 'PPLA2') score += 5_000_000;
  if (preferredCc && item.country_code === preferredCc) {
    score += 100_000_000;
  }
  return score;
}

function formatPlace(item, aliasMatch = null) {
  const zhName = aliasMatch?.zh || item.name;
  const country = item.country || (item.country_code === 'HK' ? '中国香港' : item.country_code === 'MO' ? '中国澳门' : item.country_code === 'TW' ? '中国台湾' : item.country_code || '');
  const adminRaw = String(item.admin1 || '').split(' or ')[0].trim();
  const adminClean = stripChineseSuffix(adminRaw);
  const admin =
    adminRaw &&
    adminRaw !== zhName &&
    adminRaw !== item.name &&
    adminClean !== zhName &&
    adminRaw !== `${zhName}都`
      ? adminRaw
      : '';
  const regionParts = [admin, country].filter(Boolean);
  const uniqueRegion = [...new Set(regionParts)].join(' · ');

  return {
    id: item.id || `${item.latitude},${item.longitude}`,
    name: zhName,
    rawName: item.name,
    englishHint: aliasMatch?.en || '',
    region: uniqueRegion || country || '全球',
    country,
    countryCode: item.country_code || '',
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone || 'auto'
  };
}

function mergePlaces(primaryList, secondaryList, limit) {
  const out = [];
  const seen = new Set();

  for (const p of [...primaryList, ...secondaryList]) {
    const key = `${stripChineseSuffix(p.name)}|${p.countryCode}|${Math.round(p.latitude * 4)},${Math.round(p.longitude * 4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * 搜索城市候选列表（支持中国全国县级城市 + 全球中英文城市）
 */
export async function searchCities(rawQuery, limit = 6) {
  const cleaned = normalizeCityQuery(rawQuery);
  if (!cleaned) return [];

  const lower = cleaned.toLowerCase();
  const exactAlias = ALIAS_INDEX.get(lower) || ALIAS_INDEX.get(stripChineseSuffix(cleaned).toLowerCase());

  // 1. 先检索中国全量省市区县库（0ms 毫秒级）
  const cnMatches = await searchCnRegions(cleaned, limit);
  const cnPlaces = cnMatches.map((m) => m.place);
  const hasExactCnHit = cnMatches.length > 0 && cnMatches[0].score >= 1000;

  // 若输入明确精确命中中国内地省市区县（且不是海外城市别名），直接优先返回，速度最快且绝不错配
  if (hasExactCnHit && (!exactAlias || exactAlias.cc === 'CN')) {
    if (cnPlaces.length >= limit || /[\u4e00-\u9fa5]/.test(cleaned)) {
      return cnPlaces.slice(0, limit);
    }
  }

  // 2. 若命中全球城市别名表（如 Tokyo / 东京 / New York / 纽约 / 香港 / 台北）
  if (exactAlias && exactAlias.cc !== 'CN') {
    const results = await fetchGeocoding(exactAlias.en, 'zh', 8);
    if (results.length > 0) {
      const sorted = [...results].sort((a, b) => scorePlace(b, exactAlias.cc) - scorePlace(a, exactAlias.cc));
      const top = formatPlace(sorted[0], exactAlias);
      const others = sorted.slice(1).map((r) => formatPlace(r));
      return mergePlaces([top], [...others, ...cnPlaces], limit);
    }
  }

  // 3. Open-Meteo 全球地理编码（处理国际城市、乡镇及英文城市）
  let results = [];
  try {
    results = await fetchGeocoding(cleaned, 'zh', 10);

    if (results.length === 0) {
      const stripped = stripChineseSuffix(cleaned);
      if (stripped && stripped !== cleaned) {
        results = await fetchGeocoding(stripped, 'zh', 10);
      }
    }

    if (results.length === 0) {
      const partialMatches = CITY_ALIASES.filter((item) =>
        item.aliases.some((a) => a.toLowerCase().includes(lower))
      ).slice(0, 3);

      if (partialMatches.length > 0) {
        const batch = await Promise.all(
          partialMatches.map(async (entry) => {
            const list = await fetchGeocoding(entry.en, 'zh', 3);
            if (!list.length) return null;
            list.sort((a, b) => scorePlace(b, entry.cc) - scorePlace(a, entry.cc));
            return formatPlace(list[0], entry);
          })
        );
        const valid = batch.filter(Boolean);
        if (valid.length > 0) {
          return mergePlaces(cnPlaces, valid, limit);
        }
      }
    }

    if (results.length === 0) {
      results = await fetchGeocoding(cleaned, 'en', 8);
    }
  } catch (_) {
    // 网络地理编码波动时，仍可返回中国县级本地库结果
    if (cnPlaces.length > 0) return cnPlaces.slice(0, limit);
    throw _;
  }

  const remotePlaces = [...results]
    .sort((a, b) => scorePlace(b) - scorePlace(a))
    .map((item) => {
      const matchedAlias = CITY_ALIASES.find(
        (entry) =>
          entry.cc === item.country_code &&
          (entry.en.toLowerCase() === String(item.name || '').toLowerCase() ||
            entry.aliases.includes(String(item.name || '').toLowerCase()))
      );
      return formatPlace(item, matchedAlias || null);
    });

  // 中文搜索或命中中国省市区县拼音（含前缀）时，优先展示中国省市区县
  const hasCnPrefixHit = cnMatches.length > 0 && cnMatches[0].score >= 600;
  const preferCnFirst = /[\u4e00-\u9fa5]/.test(cleaned) || hasExactCnHit || hasCnPrefixHit;
  return preferCnFirst
    ? mergePlaces(cnPlaces, remotePlaces, limit)
    : mergePlaces(remotePlaces, cnPlaces, limit);
}

/**
 * 解析单个最匹配的城市/区县
 */
export async function resolveCity(rawQuery) {
  const list = await searchCities(rawQuery, 6);
  return list[0] || null;
}

/**
 * 通过经纬度反向解析中文城市/区县名（供浏览器一键定位使用）
 */
export async function reverseGeocode(latitude, longitude) {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&localityLanguage=zh`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      const rawLocality = data.locality || '';
      const rawCity = data.city || '';
      const chosen = rawLocality || rawCity || data.principalSubdivision || '当前位置';
      const regionParts = [rawCity, data.principalSubdivision, data.countryName]
        .filter((p) => p && p !== chosen);
      return {
        id: `${latitude.toFixed(3)},${longitude.toFixed(3)}`,
        name: chosen,
        rawName: chosen,
        englishHint: '',
        region: [...new Set(regionParts)].join(' · ') || data.countryName || '当前定位',
        country: data.countryName || '',
        countryCode: data.countryCode || '',
        latitude,
        longitude,
        timezone: 'auto'
      };
    }
  } catch (_) {
    // 忽略逆地理编码失败，回退为坐标展示
  }

  return {
    id: `${latitude.toFixed(3)},${longitude.toFixed(3)}`,
    name: '当前位置',
    rawName: '当前位置',
    englishHint: '',
    region: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
    country: '',
    countryCode: '',
    latitude,
    longitude,
    timezone: 'auto'
  };
}
