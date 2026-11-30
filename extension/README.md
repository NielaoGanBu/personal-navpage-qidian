# 起点 · 离线新标签页扩展（v2.0）

## 安装步骤（Chrome / Edge）
1. 在仓库根目录执行：
   ```bash
   pnpm install
   pnpm run package:extension
   ```
2. 打开 `chrome://extensions/`（或 `edge://extensions/`），开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择生成的 `dist-extension/qidian-newtab/` 文件夹。
4. 新建标签页即可看到全新纯 Dock 个人桌面；首次提示是否保留新标签页更改时选择「保留」。

## 与 Wallpaper Engine 联动
扩展运行在本地 `chrome-extension://` 下，可直接连接本机 `http://127.0.0.1:41930` 的 `we-bridge` 服务，详见 [we-bridge/README.md](../we-bridge/README.md)。
