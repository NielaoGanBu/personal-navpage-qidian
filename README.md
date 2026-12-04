# 起点 · 个人桌面起始页（v2.0）

以 **macOS 桌面美学** 重新设计的现代化个人起始页：去掉沉重的传统网址磁贴墙，首屏仅保留 **全屏氛围壁纸 + 居中时钟与聚光灯搜索 + 底部三段式悬浮 Dock**，兼顾极致视觉留白与高频效率。

使用 **Vite + React 19 + TypeScript + Tailwind CSS v4 + @dnd-kit** 构建，一套源码同时产出**纯静态网页**与 **Chrome / Edge 离线新标签页扩展（Manifest V3）**，并附带零依赖的 **Wallpaper Engine 本地桥接服务**。

---

## 核心特性

- **纯 Dock 桌面架构（0 冗余 + macOS 放大镜动效）**
  - **左段（高频直达）**：放置每天必开的核心网站，支持 `@dnd-kit` 丝滑拖拽排序与右键菜单快速编辑/移除；
  - **中段（文件夹栈 Stacks）**：点击 2×2 等比缩略文件夹从 Dock 正上方平滑弹出毛玻璃网格，支持增删与一键固定到 Dock；
  - **右段（按需工具）**：集成「启动台 · 全部书签」「专注浮窗（待办 / 番茄钟 / 速记便签）」「外观（壁纸 / Dock / WE 桥接）」「快速添加」，平时彻底隐身不占画面；
  - **可定制动效与尺寸**：支持开关 **60fps macOS 放大镜波浪效果**，并可实时调节放大倍率（`1.25×`～`1.9×`）、Dock 图标大小（`36px`～`68px`）与底栏高度；全宽度自适应（窄屏自动等比收紧或切换横向轻扫，支持鼠标滚轮横滑）。
- **自适应实时天气**
  - 左上角轻量化毛玻璃天气胶囊，接入免费免 Key 的 **Open-Meteo**（30 分钟本地缓存 + 离线兜底），点击展开体感/湿度/风速与 4 天天气预报，支持中文城市搜索、浏览器自动定位、`°C / °F` 切换与显隐开关。
- **4 层自适应壁纸可读性保护**
  - 任何壁纸（内置 / 本地图片 / 动态视频）加载后，自动通过离屏画布按「时钟区 / 搜索区 / Dock 区」采样 WCAG 相对亮度与像素方差；
  - 亮底雪景自动切为**浅色磨砂玻璃 + 深色文字**，暗底切为**深色通透玻璃 + 浅色文字**，并搭配非线性**局部渐进护盾（Scrim）**，不把整张壁纸蒙灰发脏；
  - 保留「自动 / 深色 / 浅色」玻璃色调、柔焦与护盾强度手动微调，以及 `prefers-reduced-transparency` 无障碍实底兜底。
- **全能壁纸引擎（含 Wallpaper Engine 联动）**
  - **内置 6 套离线 Canvas 艺术壁纸**（雪山晨曦、岚山暮色、北欧极夜、鎏金沙丘、雾林清晓、晴雪素白）；
  - **本地图片 & MP4 / WebM 动态视频壁纸**：存入浏览器 IndexedDB，可直接拖入 Wallpaper Engine 创意工坊里的 `.mp4` / `.webm` 视频文件，切走标签页自动暂停省电；
  - **Wallpaper Engine 本地桥接（`we-bridge`）**：运行 `npm run we-bridge` 监听本机 WE `config.json`，通过 SSE 实时同步当前壁纸（Video 支持 HTTP Range 流式播放，Web 支持全屏渲染，Scene 自动回退预览图）。
- **聚光灯统一搜索**
  - 按 `/` 一键聚焦，实时检索 Dock、文件夹与全部书签，支持 `↑/↓`、`Enter`、`Shift+Enter` 强制搜全网、`Esc` 清空与中文输入法防误触；
  - 内置安全算式计算器（如输入 `128*8` 回车复制结果），支持自定义搜索引擎。
- **书签管理与无服务端云同步**
  - 支持直接导入 Chrome / Edge / Safari 导出的 `bookmarks.html`（自动保留目录并去重）；
  - 支持本地 JSON 导入导出，以及 **GitHub Gist** / **WebDAV** 无后端跨设备同步。

---

## 快速开始

```bash
pnpm install
pnpm run dev
```

### 生产构建（纯静态站点）

```bash
pnpm run build
```

生成的 `dist/` 目录可直接上传至 Nginx（参考 [nginx.conf](nginx.conf)）、Cloudflare Pages 或 Vercel 托管。

页面右下角（窄屏为顶部中间）显示的 ICP 备案号在 [src/data/site.ts](src/data/site.ts) 中配置，部署到自己的域名时改成自己的备案号，或把 `text` 留空隐藏。浏览器扩展的离线新标签页不显示备案号。

### 打包浏览器离线新标签页扩展

```bash
pnpm run package:extension
```

生成 `dist-extension/qidian-newtab/` 与 `dist-extension/qidian-newtab-2.0.0.zip`，详见 [extension/README.md](extension/README.md)。

### 启动 Wallpaper Engine 本地桥接（可选）

```bash
npm run we-bridge
# 或手动指定路径
node we-bridge/server.mjs --config "D:\SteamLibrary\steamapps\common\wallpaper_engine\config.json"
```

详见 [we-bridge/README.md](we-bridge/README.md)。

### 运行测试

```bash
pnpm test
```

---

## 许可证

本项目原创代码与文档采用 [MIT License](LICENSE)。`public/icons/` 中的第三方品牌图标权利归各自品牌方所有，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
