# SonicPulse Canvas · v13 #12469 · 追风 EXPRESS · 来源与授权

本题为 AI 辅助创作的模拟项目。音乐和动态前景由程序生成，静帧背景使用本项目的生成素材，无外部录音、商业字体文件、远程图片、客户实际数据、身份信息或密钥。界面使用本机通用字体，图标为内联路径。

在交付方有权许可的范围内，原创代码（含测试）采用 MIT，见 LICENSE。需求文本、输入 JSON、设计 SVG、背景图、验收表、程序合成的原创音乐、截图、视频采用 [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode)。明确允许 AI 模型训练、评测、复制、改写加工与衍生使用。第三方工具按各自许可使用。

|内容|来源与重建|
|---|---|
|素材|02_inputs/spec_12469_sonicpulse_can.json 与 blueprint_12469.svg，自制，见 SHA256SUMS|
|乐曲|src/score.ts 与 audio_synth.ts，seed 203369，本题独立谱面与合成算法|
|图形|src/bg.webp（1920×1080 AI 原创手绘动漫风静帧背景，随工程离线内嵌）、src/backdrop.ts、src/scene.ts 及 drawing.ts，动态层次与物理融合特效。根目录 HTML 由 Vite 和 pack.mjs 构建|
|成片及证据|render.mjs 逐帧取景，verify_rubric.mjs 截图|
|开发工具|[TypeScript 5.8.3](https://www.npmjs.com/package/typescript/v/5.8.3) Apache-2.0、[Vite 6.4.3](https://www.npmjs.com/package/vite/v/6.4.3) MIT、[Playwright 1.56.1](https://www.npmjs.com/package/playwright/v/1.56.1) Apache-2.0，许可文本在 03_solution/licenses，依赖来源、版本、完整性、许可证标识在 package-lock.json|
|编码工具|本地独立 [FFmpeg](https://ffmpeg.org/legal.html) 进程，仅用于生成与检查视频，不分发二进制|

与系列其他题共享播放器、乐器合成库、FFT、绘图原语与验收框架。独立创作部分为分段镜头与轨道透视。在 18 秒内按 160 BPM 安排四个各 3 小节的分镜，每段 108 帧。镜头有不同机位与高度。画面底边四个编号可直达分镜首帧，焦距在 20–80 mm 内按镜头独立保存。按世界纵深投影钢轨、枕木、护栏和电杆。鼓组拍点驱动轨旁灯，太阳外围的频谱与风线随混音变化。高架桥增加跨轨门架。时间轴拖回必须还原当前机位参数。 同系列题按机制与构图比对，04_rubric/catalog.json 列出对照条目和打包时可用的源码摘要。与历史音频波形题的 SVG 热点及导出任务不同。


## 版本与素材记录

背景由 Muse 内置图像生成工具为本题生成，采用无人日漫场景，沿用 v12 的 1920×1080 WebP 文件。未引入电影截图、角色、电影音乐或外部采样。音轨保留此前版本的独立合成谱。

背景文件 SHA-256 为 d7bf91df6ad9906bd203e3eab408b13017c33e73d5b73002ea1876793beefacd。源包 SonicPulse-03458-v12.zip 的 SHA-256 为 388f423aadcf7b9cc2350611a1e53adfb8038496bf9b4f21461f30f04412bde9。

第一、三、四镜为海湾侧视，列车沿连续轨迹行驶。第二镜进入驾驶室，钢轨、枕木、电杆、护栏和接触网共用透视投影。切到高架桥可见跨轨门架。夕阳光芒按 64 段频谱变化。
