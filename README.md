# Peek-a-Boo ABC（Michael 专属英文启蒙 PWA）

专为 2.5 岁幼儿设计的护眼暖色绘本风英文启蒙互动 PWA。纯静态前端项目，零服务器依赖，所有家庭照片与家长录音仅存储在设备本地 IndexedDB。

## 默认配置
- 宝宝小名：`Michael`
- 首批默认解锁字母：`F (Fish)`、`N (Noodle)`、`O (Orange)`、`Q (Queen)`、`S (Shark)`、`W (Whale)`、`Z (Zebra)`
- 离线默认英文语音：`edge-tts` (`en-US-AnaNeural`, 语速 `-12%`)，已内置于 `public/audio/`

## 本地开发与构建

```bash
npm install
npm run dev
npm run build
```

## 重新生成离线语音（可选）

如果修改了 `src/data/letters.json` 或希望换其他发音人/宝宝小名：

```bash
pip install edge-tts
python scripts/generate_audio.py --name Michael --voice en-US-AnaNeural --rate -12% --force
```

## 静态部署（Cloudflare Pages / GitHub Pages）
- **构建命令**：`npm run build`
- **输出目录**：`dist`
- 手机访问部署地址后，在 iOS Safari 点击「分享 → 添加到主屏幕」，或在安卓浏览器点击「添加到主屏幕」，即可全屏离线运行。
