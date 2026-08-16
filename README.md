# dsh-done-sound

DSH 回合完成提示音插件：**agent 回答结束或执行结束时播放提示音**。纯 Web Audio 合成音效（无外部音频文件），开箱即响；支持按结果区分音色、音量调节与自定义音频 URL。

## ✨ 功能

| 能力 | 说明 |
|------|------|
| 🔔 完成提示音 | 每个回合结束（回答完毕 / 工具执行完毕）自动播放 |
| 🎵 按结果分音色 | 成功=上扬双音，失败/中断=下沉双音；或统一「叮」声 |
| 🎚️ 音量调节 | 设置面板滑块（0–100%） |
| 🔗 自定义音频 | 支持任意 mp3/wav/ogg URL 替换内置音效 |
| 🎯 精细控制 | 总开关 / 仅失败时响 / 页面切走时是否播放 |
| 🔉 试听按钮 | 设置面板一键试听当前配置 |
| 🌐 中英双语 | 跟随 DSH 界面语言 |

## 📦 安装

```sh
dsh plugin --profile web add dsh-done-sound
# 或 GitHub 直装：
dsh plugin --profile web add "git+https://github.com/JerryLu03/dsh-done-sound.git"
```

安装后**重启 DSH**，然后到 **设置 → 完成提示音** 调整偏好（默认已启用，音量 70%）。

## 🧭 工作原理

```
host（Node）
 └─ sessionProjections 注册 done-sound 投影
     └─ 纯 fold 会话日志：turn/start 打开 → turn/end 产出 { turn, reason }
         └─ 通过投影缝推送到浏览器（无需改 harness）

client（浏览器）
 ├─ 监听会话列表 → 读每个会话的 done-sound 投影
 ├─ 检测 turn 推进（首次观察只播种基线，历史回合不补响）
 ├─ 连接重置后重新播种（断线期间完成的回合不补响）
 └─ 按设置播放：Web Audio 合成（内置音色）或自定义 URL
```

- **子代理回合**不响（避免嘈杂），只响主会话回合；
- **浏览器自动播放策略**：首次点击页面任意位置后 AudioContext 预热，之后可随时出声；设置面板的「试听」按钮本身就是用户手势；
- 与 dsh-notification 同款投影机制，但刻意最小化：只追踪 turn + reason，不携带回复文本。

## ⚙️ 设置项

| 设置 | 默认 | 说明 |
|------|------|------|
| 启用提示音 | 开 | 总开关 |
| 音量 | 70% | 0–100% |
| 音色 | 自动 | 自动（成功/失败区分）/ 统一叮 / 自定义 URL |
| 音频 URL | 空 | 自定义音频地址（音色=自定义时生效） |
| 仅失败/中断时响 | 关 | 成功回合静音 |
| 页面切走时播放 | 开 | 标签页隐藏/最小化时也尝试播放 |

## 🔧 开发

```sh
pnpm install        # devDeps 含宿主类型包（link 到本机 DSH 安装目录）
pnpm run typecheck  # tsc --noEmit
pnpm run build      # esbuild → lib/index.js（host）+ lib/client.js（client）
pnpm test           # node:test 投影 fold 单元测试
```

### 目录结构

```
dsh-done-sound/
├── package.json          # dsh.bundle manifest + exports["./client"]（client 模块声明）
├── cordis.patch.yml      # host 入口注册
├── dsh.plugin.json       # 插件清单（market 用）
├── build.mjs             # esbuild 双产物构建（client 带 __ModuleLoader__ 手shake）
├── src/
│   ├── index.ts          # host 入口：注册 done-sound 投影
│   ├── projection.ts     # 纯 fold：turn/start → turn/end → { turn, reason }
│   ├── contract.ts       # 共享契约（投影载荷 + 设置形状）
│   └── client/
│       ├── index.tsx     # 监听 + 播放决策 + 设置面板注册
│       ├── sound.ts      # Web Audio 合成（ding/success/fail + 自定义 URL）
│       ├── store.ts      # 设置持久化（host 文件，串行队列写回）
│       ├── locales.ts    # zh/en 字典 + LocaleNamespaceMap 扩展
│       └── SettingsSection.tsx  # 设置面板表单（本地态 + 提交时机）
└── tests/                # 投影 fold 单元测试
```

## 📚 开发注意事项（踩坑沉淀，新插件开发必读）

**DSH 插件加载机制**
- client 模块被发现依赖两处声明，缺一不可：
  1. package.json 的 `dsh.client`（`{ platform: "web", inject: [...] }`）；
  2. `exports` 必须包含 `"./package.json": "./package.json"`——dsh-client-modules
     用 `require.resolve('包名/package.json')` 读元数据，exports 封死子路径会
     被**静默跳过**（表现为 `/plugins/<id>/client.js` 404，无任何报错）。
- cordis.patch.yml 的 `name` 用**裸包名**（client 扫描按 entry 的 name 字段
  解析包）；host 模块本身也可以用裸包名加载（dsh-app-boot 用 Node internal
  loader 以 profile 目录为 base 解析）。

**设置持久化**
- ❌ 不要用浏览器 localStorage：DSH web 以 `--port 0` 随机端口启动，
  localStorage 按 origin（含端口）隔离，每次重启设置就"消失"。
- ✅ 用 host 文件（本插件模式）：host 注册 GET/POST HTTP 路由读写
  `~/.dsh/<插件名>.json`，client 启动时拉取、提交时串行写回。

**React 交互正确性**
- 外部 store（SnapshotStore）必须用 `useSyncExternalStore` 订阅，
  只 `getSnapshot()` 读一次不会随更新重渲染（表现为提交后 UI 回弹）。
- 高频控件（滑块、输入框）拖动/打字期间只走本地 state，松手/失焦才提交
  store 并持久化（否则每次 input 事件都写 store + localStorage，交互卡顿）。

**排障技巧**
- 加载问题看运行实例的 `window.__DSH_BOOT__`（index.html 内嵌的 client
  entry 清单）——插件在不在清单里，一眼定位加载层问题；
- 可以用第二个临时实例（`dsh --profile web --port <其它端口>`）复现加载与
  持久化，不必反复重启生产实例。

## ⚠️ 已知限制

- 浏览器自动播放策略：首次用户交互前不会出声（交互后永久可用）；
- 子代理（subagent）完成的回合不响（有意为之）；
- 断线期间的完成不补响（连接重置即重播种）；
- 自定义 URL 播放依赖浏览器音频解码，坏链接静默忽略。

## 📄 License

MIT
