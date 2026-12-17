# 趣云天气 · 全球实时天气查询

简洁美观、免 API Key、适配多设备的天气查询网站，支持中英文城市搜索与「网址 + 城市」直达查询。

## 主要特性

- **网址 + 城市直达查询（中文、中文拼音、英文皆可）**
  - `https://你的域名/北京` 或 `https://你的域名/beijing`
  - `https://你的域名/昆山` 或 `https://你的域名/kunshan`
  - `https://你的域名/榆中县` 或 `https://你的域名/yuzhongxian`、`https://你的域名/lanzhouyuzhong`
  - `https://你的域名/东京` 或 `https://你的域名/dongjing`、`https://你的域名/Tokyo`
  - 同时兼容 `/?city=城市名` 与 `/#/城市名`
- **智能中英文与全国县级城市解析**：内置中国境内全部 3100+ 省/地级市/县级市/县/区/旗坐标与拼音库，以及全球 100+ 常见国际城市中文别名库，支持中文全称、简称、省市+区县组合（如“苏州昆山”“兰州榆中”）与英文拼音实时联想查询。
- **全面气象数据**：实时气温、体感温度、24 小时逐小时温度曲线与降水概率、未来 10 天温差区间预报、空气质量（AQI / PM2.5 / PM10）、风向指南针与风级、紫外线指数、湿度、花粉指数及日出日落太阳弧线。
- **动态氛围与多设备适配**：根据当前天气与当地昼夜自动切换天空主题，响应式适配手机、平板与桌面宽屏。
- **零后端、免 Key 上线**：基于 [Open-Meteo](https://open-meteo.com/) 免费开放接口，纯静态文件开箱即部署。

## 上线部署（任选其一）

仓库已内置各主流静态平台的路径重写配置，直接上传或关联 GitHub 仓库即可支持 `/城市名` 访问：

- **Vercel**：直接导入仓库，已配置 [vercel.json](./vercel.json)
- **Cloudflare Pages / Netlify**：直接导入仓库，已配置 [_redirects](./_redirects)
- **GitHub Pages**：在仓库 Settings → Pages 开启部署，已配置 [404.html](./404.html) 自动兼容根域名与仓库子路径（如 `https://用户名.github.io/tianqi/北京`）

## 中国境内接入和风天气（可选，推荐自建服务器 / 1Panel）

前端已内置双源切换：中国境内会优先请求同源代理 `/api/qweather/*`（和风天气官方气象局实况 + 生态环境部中国国标 AQI），若未配置代理或查询海外城市则自动无缝回退 Open-Meteo（国内采用国标 HJ 633-2012 换算 AQI）。

在 **1Panel → 网站 → `tianqi.forin.cc` → 配置 → 配置文件** 的 `server { ... }` 内添加以下代理片段（API Key 仅保存在服务端，不暴露到前端）：

```nginx
location ^~ /api/qweather/ {
    proxy_pass https://你的专属API_HOST/;
    proxy_ssl_server_name on;
    proxy_set_header Host 你的专属API_HOST;
    proxy_set_header X-QW-Api-Key "你的和风API_KEY";
    proxy_set_header Accept-Encoding "";
    proxy_connect_timeout 5s;
    proxy_read_timeout 8s;
}
```

如需同时开启 **15 分钟服务端缓存**（大幅节省免费额度并加速响应）：
1. 在 **1Panel → 应用商店 → 已安装 → OpenResty → 配置修改** 的 `http { ... }` 块内加入一行：
   ```nginx
   proxy_cache_path /tmp/qweather_cache levels=1:2 keys_zone=qweather_cache:10m max_size=100m inactive=30m use_temp_path=off;
   ```
2. 在上面的 `location ^~ /api/qweather/ { ... }` 内追加：
   ```nginx
   proxy_cache qweather_cache;
   proxy_cache_key "$uri?$args";
   proxy_cache_valid 200 15m;
   proxy_cache_use_stale error timeout updating http_500 http_502 http_503 http_504;
   add_header X-Cache-Status $upstream_cache_status;
   ```

## 本地预览

无需安装任何依赖，在项目目录下运行：

```bash
node dev-server.js
```

然后在浏览器访问 `http://localhost:3000`（或 `http://localhost:3000/上海`、`http://localhost:3000/Tokyo`）。
