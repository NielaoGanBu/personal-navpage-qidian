# Wallpaper Engine 本地桥接服务（`we-bridge`）

本脚本零依赖（仅需 Node.js >= 20），仅监听本机 `127.0.0.1:41930`，用于把本机 Steam Wallpaper Engine 当前正在使用的壁纸同步到「起点」新标签页。

## 启动方式

```bash
# 自动探测默认 Steam 安装路径
npm run we-bridge

# 若 Steam / Wallpaper Engine 安装在其他盘符，可手动指定 config.json
node we-bridge/server.mjs --config "D:\SteamLibrary\steamapps\common\wallpaper_engine\config.json"

# 自定义端口
node we-bridge/server.mjs --port 41930
```

启动后，在「起点」页面底部 Dock 点击 **壁纸图标 → WE 桥接 → 启用 Wallpaper Engine 自动跟随** 即可。

## 支持类型说明

| Wallpaper Engine 壁纸类型 | 同步效果 |
| --- | --- |
| **Video（视频）** | 支持 HTTP Range 流式播放，100% 原样高清动态循环，切走标签页自动暂停省 GPU |
| **Web（网页）** | 本地静态托管，全屏 `<iframe>` 原样互动渲染 |
| **Scene（专有着色器）** | 浏览器无法原生运行 `.pkg` 着色器，自动回退显示该壁纸的 `preview.gif/jpg` 预览图；也可录屏成 MP4 直接在「图片 / MP4」页签上传 |

## 安全性
- 仅绑定 `127.0.0.1`，不对外网暴露；
- 所有静态文件读取严格校验路径边界，防止越权访问壁纸目录之外的文件。
