# 复现 SonicPulse Canvas · v13 #12469 · 追风 EXPRESS

工作目录为解压出来的 SonicPulse-03458。仅观看无需安装。开发需 Node 22 LTS、npm、Chromium 或 Chrome。首次获取依赖需要 npm 源或预热缓存。优先使用 CHROME 环境变量指定的可执行文件，然后查找 Playwright Chromium、系统 Chrome。若未装浏览器，先安装依赖并在 03_solution 下运行 npx playwright install chromium。运行时不加载网络资源。

```sh
npm ci --prefix 03_solution && npm run --prefix 03_solution typecheck && npm run --prefix 03_solution build
node 04_rubric/verify_rubric.mjs --strict --report 04_rubric/rubric_report.json
node 04_rubric/provenance_dedup_check.mjs --strict
node 04_rubric/check_movie.mjs
```

测试自动启动本机 127.0.0.1 预览，覆盖报告与六张关键帧与调音面板截图，失败返回非零退出码。手动预览用 npm run --prefix 03_solution preview。构建产物 03_solution/dist/offline.html 可单文件复制，根目录 EXPRESS.html 是打包时的副本。

## 重渲染默认混音

另需 PATH 中有支持 libx264 与 AAC 的 FFmpeg 及 ffprobe。脚本使用本机命令行编码，包中不包含编码器。

```sh
npm run --prefix 03_solution film -- ../EXPRESS.mp4
node 04_rubric/check_movie.mjs
```

逐帧调用 seekFrame，以固定 24 fps 编码。同一 PCM 直接送入音轨，无需录屏、麦克风或实时等待。不同系统字体、抗锯齿和编码器可能改变文件字节，数值验收用编码前 PCM。
