# SonicPulse Canvas · v13 #12469 · 追风 EXPRESS · 参考工程

在 18 秒内按 160 BPM 安排四个各 3 小节的分镜，每段 108 帧。镜头有不同机位与高度。画面底边四个编号可直达分镜首帧，焦距在 20–80 mm 内按镜头独立保存。按世界纵深投影钢轨、枕木、护栏和电杆。鼓组拍点驱动轨旁灯，太阳外围的频谱与风线随混音变化。高架桥增加跨轨门架。时间轴拖回必须还原当前机位参数。

src/data.ts 直接引用同仓输入。instruments.ts 用振动模态、叠加振荡器和多路反馈混响合成音色。score.ts 编排声部并处理总线，audio_synth.ts 合成 PCM 与输出 WAV，beat_detector.ts 从采样拍点计算速度，fft_ring.ts 以 Hann 窗及基二 FFT 分析混音。theme_palettes.ts 提供色板，scene.ts 生成本题专属构图，drawing.ts 为绘图原语，main.ts 负责交互及 Web Audio。无音频设备时以单调时钟推进，两个时钟都定位到整数帧。

浏览器控制台可用 window.seekMs(1000) 或 window.seekFrame(24) 暂停定位，用 window.__SONIC__ 读取冻结快照。window.audioWav() 返回当前完整混音的 Base64 WAV。输出默认片见根目录，构建和重渲染步骤见 SETUP_ENV.md。


第一、三、四镜为海湾侧视，列车沿连续轨迹行驶。第二镜进入驾驶室，钢轨、枕木、电杆、护栏和接触网共用透视投影。切到高架桥可见跨轨门架。夕阳光芒按 64 段频谱变化。

light.ts 记录绘制时使用的频段、基准长度、增益和实际长度。window.__spectrum__ 返回最近一帧这些参数的副本。水面渲染与背景使用同一套缩放和平移参数。
