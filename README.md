<div align="center">
  <img src="src-tauri/icons/icon.png" alt="YIERBUBU 一二和布布" width="88" height="88" />
  <h1>YIERBUBU · 一二和布布</h1>
  <p>
    <strong>轻量透明置顶的「一二和布布」桌面敲键盘宠物</strong><br />
    <sub>Rust + Tauri v2 + TypeScript Canvas 2D 打造 · 双角色交接换班 · 3D 透视按键投影 · 揉头爆汗互动 · 9 种生态待机彩蛋</sub>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Version-v0.1.1-f28ba6?style=flat-square" alt="Version v0.1.1" />
    <img src="https://img.shields.io/badge/Tauri-v2%20%2B%20Rust-c98660?style=flat-square&logo=tauri&logoColor=fff" alt="Tauri v2 + Rust" />
    <img src="https://img.shields.io/badge/Frontend-TypeScript%20%2B%20Canvas%202D-583a2e?style=flat-square&logo=typescript&logoColor=fff" alt="TypeScript + Canvas 2D" />
    <img src="https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%2010%2F11%20%7C%20Web%20%E9%A2%84%E8%A7%88-818cf8?style=flat-square" alt="Platform macOS, Windows & Web" />
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-22c55e?style=flat-square" alt="MIT License" /></a>
  </p>

  <p>
    <a href="#demos"><strong>🎬 实机动态演示</strong></a> &nbsp;·&nbsp;
    <a href="#features"><strong>✨ 特色动画与彩蛋</strong></a> &nbsp;·&nbsp;
    <a href="#interactions"><strong>🎮 交互与待机机制</strong></a> &nbsp;·&nbsp;
    <a href="#companion"><strong>💬 陪伴气泡</strong></a> &nbsp;·&nbsp;
    <a href="#play"><strong>🎮 能玩能养</strong></a> &nbsp;·&nbsp;
    <a href="#settings"><strong>⚙️ 设置与系统托盘</strong></a> &nbsp;·&nbsp;
    <a href="#quickstart"><strong>🛠️ 运行与打包安装</strong></a>
  </p>
</div>

> **来源与许可声明**：本项目基于 [RedIce007/YIERBUBU](https://github.com/RedIce007/YIERBUBU)（MIT License）修改，属于**非官方个人定制版**，新增了陪伴气泡、自定义称呼与轻记忆功能。代码遵循 MIT 协议；「一二和布布」角色及相关形象的权利归原权利人所有，本项目仅供个人非商业用途，请勿用于商业场景。详见文末「开源协议与来源」。

<br />

<a id="demos"></a>

## 🎬 实机动态演示

<table>
  <tr>
    <td align="center" width="50%" valign="top">
      <img src="docs/demos/hero-yier-typing.webp" alt="一二实时敲键、粉光透视按键投影、连击爆汗与揉头互动演示" width="100%" />
      <br />
      <strong>🐼 一二 · 实时敲键 × 粉光投影 × 爆汗 &amp; 揉头</strong>
      <br />
      <sub>全局键鼠实时同步 · 连续速打 3 秒触发努力爆汗 · 左键按头软弹揉头</sub>
    </td>
    <td align="center" width="50%" valign="top">
      <img src="docs/demos/hero-character-switch.webp" alt="一二与布布双角色 4.7 秒专属交接换班及布布白光按键投影演示" width="100%" />
      <br />
      <strong>🔄 一二 ↔ 布布 · 4.7s 专属交接换班动画</strong>
      <br />
      <sub>跳下转椅跑动击掌交接 · 一二粉白键帽粉光 / 布布经典灰键帽白光</sub>
    </td>
  </tr>
</table>

---

<a id="features"></a>

## ✨ 核心特性与动态彩蛋

<table>
  <tr>
    <td align="center" width="50%" valign="top">
      <img src="docs/demos/demo-entrance-exit.webp" alt="开机从键盘后粗现出场与托盘退出一脚蹬桌下班动画演示" width="100%" />
      <br />
      <strong>✨ 开机「粗现」出场 × 🚪 托盘「蹬桌下班」退场</strong>
      <br />
      <sub>启动时从键盘后探头粗现就座 · 托盘退出时皱眉一脚蹬飞键盘，手写「下班」潇洒离场</sub>
    </td>
    <td align="center" width="50%" valign="top">
      <img src="docs/demos/demo-idle-fishing-phone.webp" alt="长待机自动轮换：一二转椅摸鱼与布布左右放风偷偷玩手机演示" width="100%" />
      <br />
      <strong>🐟 长待机轮换：转椅摸鱼 × 📱 偷偷玩手机</strong>
      <br />
      <sub>无操作满 2 分钟自动轮换：滑离工位翘脚拍大鱼「摸鱼中…」，或左右放风偷偷低头刷手机</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%" valign="top">
      <img src="docs/demos/demo-idle-drinks.webp" alt="短待机随机小憩：一二喝热茶与布布吸珍珠奶茶演示" width="100%" />
      <br />
      <strong>☕ 短待机小憩：喝热茶 × 🧋 吸珍珠奶茶</strong>
      <br />
      <sub>闲置 25–45 秒随机触发：端起热茶吹气啜饮露笑颜，或举起珍珠奶茶猛吸「滋~」</sub>
    </td>
    <td align="center" width="50%" valign="top">
      <img src="docs/demos/demo-sleep-settings.webp" alt="深夜或深度挂机趴桌打瞌睡惊醒以及独立设置窗与系统托盘预览" width="100%" />
      <br />
      <strong>💤 深夜趴睡惊醒 × ⚙️ 独立设置窗 &amp; 托盘控制</strong>
      <br />
      <sub>深夜或久坐不动自动趴桌飘 Zzz，键鼠一动立即惊醒回工位；从桌宠右键菜单进入设置</sub>
    </td>
  </tr>
</table>

- **🐼🐻 一二 & 布布双角色 + 交接换班**：依据标准三视图精细绘制，两只角色拥有专属配色键帽、小鼠与办公转椅；切换角色时完整播放 4.7 秒跳椅击掌换班动画。
- **⌨️ 全局键鼠同步 + 视线追踪 + 疾速爆汗**：即使焦点在其他应用，桌宠依然实时跟敲按键、滑动鼠标并随键位方向转动视线；连续快速敲击超过 3 秒还会努力冒汗。
- **✨ 3D 透视按键投影（默认关闭）**：开启后敲击键帽会沿原透视向上放大并伴随立体光柱淡出——**一二**为键帽同款粉光，**布布**为清爽白光。
- **🫶 治愈揉头、捏脸 & 自由拖拽**：左键按住头顶移动即可揉头（脑袋随方向软弹摇摆并眯眼享受），按住左侧脸颊可触发对方伸爪捏脸互动，拖动身体或键盘自由摆放窗口位置，轻点键帽也能直接敲键。
- **🐟 9 种生态待机彩蛋 + 仪式感出入场**：覆盖喝热茶、喝珍珠奶茶、伸懒腰、吹口哨、一二补妆、布布抠鼻屎、转椅摸鱼、放风玩手机、深夜趴桌打瞌睡，以及开机「粗现」与退出「蹬桌下班」专属演出。
- **💬 陪伴气泡 + 自定义称呼 + 轻记忆**：出场、连续敲键、摸鱼、打瞌睡、被叫醒、揉头、捏脸、换班与退出时冒出短句气泡；称呼可在设置里填写，并记住初识日期与久别重逢。详见下方「[陪伴气泡与轻记忆](#companion)」。
- **🎮 能玩能养**：眼睛跟随鼠标、双击头/点耳朵有反应、连击特效与统计称号；可投喂热茶/奶茶攒亲密度、影响心情与台词；支持 8 项自定义配色。详见「[能玩能养](#play)」。
- **📅 每日陪伴**：每天一个小愿望（摸头/投喂/摸鱼/敲键）、连续陪伴签到、揉头爱心粒子、整点喝水提醒。
- **🪶 轻量原生体验 & 无障碍适配**：透明无边框、不占任务栏、多屏位置记忆、防越界缩放，并自动尊重系统 `prefers-reduced-motion` 减弱动态效果设置。

---

<a id="companion"></a>

## 💬 陪伴气泡与轻记忆（v0.1.1 新增）

桌宠不只会敲键盘，还会在关键时机说一句话，并记住你是谁、陪你多久。所有内容只在本机运行，不联网、不记录输入。

### 会说话的 10 个时机

| 时机 | 示例（`{name}` 为自定义称呼） |
| --- | --- |
| 出场问候 | 早上好，{name} / 初次见面，我是你的桌宠 / 好久不见，{name}！ |
| 连续敲键超过 3 秒 | 手速可以呀 |
| 开始摸鱼 / 偷偷玩手机 | 又摸鱼？ / 偷偷玩手机被发现了 |
| 趴桌打瞌睡 | 困了，先眯一会儿… |
| 被键鼠叫醒 | 被发现了！ |
| 揉头 / 捏脸 | 嘿嘿… / 诶诶诶！ |
| 换班 / 退出 | 换班啦 / 下班啦，明天见 {name} |

### 称呼与轻记忆

- 右键桌宠 →「设置…」→「陪伴」：填写称呼（≤16 字符）、开关气泡，并显示「初识第 N 天 · 一起敲过 M 天」。
- 记忆档案存于 `desktop.json`：初识日、最近使用日、累计使用天数；启动时只写一次盘。
- 问候语会区分首次见面、3 天以上久别，以及深夜 / 早上 / 下午 / 晚上。

### 不打扰的规则

- 全局 4.2 秒冷却 + 分场景冷却（摸头 30 秒、连续打字 90 秒等），不会刷屏。
- 气泡只用 DOM 展示，`pointer-events: none`，不挡拖拽与揉头；窗口隐藏时自动收起。
- 尊重系统「减少动态效果」设置；可在设置里一键关闭。
- 台词集中在 `src/speech.ts`，改完文案执行 `npm run tauri:build` 即可。

---

<a id="play"></a>

## 🎮 能玩能养（v0.1.2 新增）

### 玩

| 互动 | 反应 |
| --- | --- |
| 移动鼠标 | 坐在工位时眼睛跟随全局光标；待机、换班、出场时暂停 |
| 双击头部 | 快速压扁回弹 + 「别戳啦～」 |
| 点击耳朵 | 歪头 + 「痒～」；与双击共用 2 秒冷却 |
| 连续敲键 | 连击计数与三档特效（10 / 25 / 50），可在设置中关闭 |
| 揉头 / 捏脸 | 头顶冒出爱心粒子，亲密度越高越密（reduced-motion 下不播放） |

### 每日陪伴（v0.1.2）

| 玩法 | 规则 |
| --- | --- |
| 每日小愿望 | 每天轮换：摸摸头 5 次 / 投喂 1 次 / 摸鱼 1 分钟 / 敲键 300 次；完成 +5 亲密度与专属台词，未完成不惩罚 |
| 连续陪伴 | 连续使用天数与历史最佳；2/3/7/14/30/50/100 天有专属问候 |
| 整点提醒 | 9:00–22:00 每个整点提醒喝水/休息，设置里可关闭 |

### 养

| 玩法 | 规则 |
| --- | --- |
| 投喂 | 右键桌宠或托盘菜单「投喂热茶 / 投喂珍珠奶茶」，播放对应喝茶动画；亲密度当日首次 +5、之后 +3 |
| 亲密度 | 摸头每日前 10 次各 +1；缺席 ≥2 天每天 -5；上限 100，不阻断使用 |
| 心情 | 亲密度 <30 低落、≥70 开心，影响台词语气与待机倾向 |
| 统计与称号 | 记录今日/累计敲键、摸头、捏脸、投喂、摸鱼次数与时长；解锁「摸鱼王 / 卷王 / 头号粉丝 / 投喂达人 / 形影不离」 |

### 更像我的

- **自定义配色**：一二/布布的毛色与腮红、键帽主色、投影光柱共 8 项，设置里实时生效，可一键恢复默认。
- **生日与节日**：设置里填 `MM-DD`；生日与元旦/情人节/儿童节/国庆/平安夜/圣诞有专属问候，问候还有 8% 概率触发稀有台词。
- 所有数据只存本机 `desktop.json`，不联网、不上传。

---

<a id="interactions"></a>

## 🎮 交互操作与生态待机机制

### 桌面交互一览

| 操作方式 | 触发效果 |
| --- | --- |
| **左键按住头顶拖动** | 揉一二 / 布布的头，脑袋随拖动方向软弹摇摆 |
| **左键按住左侧脸颊拖动** | 捏一二 / 布布的脸，脸颊随鼠标拖动方向与距离拉扯，松手后软弹回正 |
| **左键拖动身体或键盘** | 自由移动透明桌宠窗口，自动记住跨屏位置 |
| **轻点桌宠键帽** | 直接触发对应键帽敲击与按键投影 |
| **全局敲键盘 / 移鼠标 / 滚轮** | 后台应用正常接收输入，桌宠实时同步敲键、握鼠与唤醒待机 |
| **右键点击角色（Windows / macOS）** | 打开快捷菜单，可进入设置、隐藏桌宠、暂停键鼠响应、开启鼠标穿透、重置位置或退出 |
| **右键点击 macOS 程序坞中的桌宠图标** | 打开设置、显示已隐藏的桌宠、关闭鼠标穿透或重置位置 |
| **桌宠已隐藏或开启穿透时点按 macOS 程序坞图标** | 重新显示桌宠并恢复鼠标点击 |
| **右键点击 Windows 托盘图标 / 点击 macOS 菜单栏图标** | 呼出托盘快捷菜单（设置、显示/隐藏、暂停、穿透、重置、退出） |

> macOS 开启「在全屏应用上方显示」后，程序坞图标会隐藏，以上程序坞操作请改用菜单栏图标。

### 生态待机时间轴

| 待机阶段 | 触发条件 | 演出动作 |
| --- | --- | --- |
| **短待机小憩** | 闲置 25–45 秒（35% 概率，3 分钟冷却） | 随机播放 **☕ 喝热茶**、**🧋 喝珍珠奶茶**、**🙌 伸懒腰**、**🎵 吹口哨**、**🎀 补妆** 或 **抠鼻屎**。补妆仅一二可触发，抠鼻屎仅布布可触发，吹口哨的抽选权重是其他单个短待机动作的一半 |
| **长待机摸鱼** | 常规时段连续无操作满 2 分钟 | 自动轮换 **🐟 转椅摸鱼** 与 **📱 偷偷玩手机** |
| **深夜 / 深度打盹** | 深夜 `23:00–05:00` 满 2 分钟，或任意时段满 8 分钟 | 进入 **💤 趴桌打瞌睡**（飘 Zzz），任意键鼠输入即刻惊醒回工位 |

---

<a id="settings"></a>

## ⚙️ 独立设置与系统托盘

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>🎛️ 独立设置窗口（右键角色后选择「设置…」）</strong>
      <ul>
        <li><strong>角色切换</strong>：在「一二」与「布布」间实时交接切换</li>
        <li><strong>无级缩放</strong>：<code>25%</code> – <code>150%</code> 实时调整窗口尺寸，自动夹紧防止越出屏幕</li>
        <li><strong>始终置顶</strong>：一键开关窗口置顶层级</li>
        <li><strong>在全屏应用上方显示</strong>（仅 macOS，默认关闭）：其他应用进入全屏时桌宠仍然可见；受系统限制，开启后会隐藏程序坞图标与 ⌘Tab 入口</li>
        <li><strong>按键投影</strong>：一键开关立体光柱与浮起键帽投影（默认关闭）</li>
        <li><strong>键鼠方向</strong>：默认「正向」，选择「反向」可将键盘和鼠标转向一二或布布</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <strong>📌 系统托盘 / macOS 菜单栏菜单（一二头像）</strong>
      <ul>
        <li><strong>设置</strong>：快速唤起独立设置窗口</li>
        <li><strong>隐藏 / 显示桌宠</strong>：随时收起或恢复桌宠画面</li>
        <li><strong>暂停 / 恢复键鼠响应</strong>：临时停止监听键鼠动作</li>
        <li><strong>开启 / 关闭鼠标穿透</strong>：穿透点击下方窗口，办公游戏零遮挡</li>
        <li><strong>重置位置 / 退出</strong>：一键归位主屏右下角，或播放「蹬桌下班」动画后退出</li>
      </ul>
    </td>
  </tr>
</table>

> [!NOTE]
> **本地隐私与配置持久化**：其他窗口获得焦点时，所有键盘与鼠标输入仍由前台应用正常接收，桌宠仅在本机内存中使用动作事件驱动画面动画，不记录也不上传任何输入内容。所有偏好设置与窗口坐标自动保存在 Windows `%APPDATA%\local.yierbubu.app\desktop.json` 或 macOS `~/Library/Application Support/local.yierbubu.desktop/desktop.json`。

---

<a id="quickstart"></a>

## 🛠️ 本地运行与打包安装

前置环境：**Node.js 18+**、**Rust (`cargo`)**（仅桌面端构建需要；纯浏览器预览只需 Node.js）。

```bash
# 1. 安装依赖
npm install

# 2. 启动桌面透明桌宠（Tauri v2 开发模式，默认占用 1420 端口）
npm run tauri:dev

# 或：仅在浏览器中快速预览（与桌面开发模式共用 1420 端口）
npm run dev
```

### 打包 macOS 应用与 DMG 安装镜像

在 macOS 上执行：

```bash
npm run tauri:build
```

构建完成后，会在以下路径生成 macOS 应用包与 DMG 安装镜像：

```text
src-tauri/target/release/bundle/macos/YIERBUBU.app
src-tauri/target/release/bundle/dmg/YIERBUBU_<版本>_<架构>.dmg
```

其中 `<架构>` 在 Apple Silicon 上为 `aarch64`，在 Intel Mac 上为 `x64`。

- 将 `YIERBUBU.app` 拖入「应用程序」文件夹即可使用。
- 首次开启后台全局键鼠同步时，请从菜单栏或右键桌宠打开「设置…」，在「全局键鼠同步」中点击「请求授权」，并在系统设置的 **隐私与安全性 → 输入监控** 中允许 `YIERBUBU`（如系统提示请重新打开应用）。
- 本地构建使用临时（ad-hoc）签名且未经 Apple 公证，适合在本机使用；直接分发给其他 Mac 会被 Gatekeeper 拦截。
- 临时签名下，每次重新构建或升级后「输入监控」授权都会失效：请在系统设置中移除旧的 `YIERBUBU` 条目后重新授权，或执行 `tccutil reset ListenEvent local.yierbubu.desktop`。

### 打包 Windows 标准安装程序

```bash
npm run tauri:build
```

构建完成后，会在以下路径生成标准 **NSIS 安装包**：

```text
src-tauri/target/release/bundle/nsis/YIERBUBU_<版本>_x64-setup.exe
```

<details>
<summary>📦 <b>安装、卸载与跨版本覆盖升级说明</b></summary>

<br />

- 安装包会将程序安装至独立目录，自动创建快捷方式，并在 Windows「已安装的应用」中注册标准卸载项。
- 后续版本升级只需更新版本号并重新执行 `npm run tauri:build`，直接运行新版安装程序即可**覆盖升级并完整保留用户配置**（`%APPDATA%\local.yierbubu.app\desktop.json`）。
- 如需校验前端 TypeScript 与 Vite 产物，可单独执行 `npm run build`。

</details>

---

## 📄 开源协议与来源

- 本仓库是 [RedIce007/YIERBUBU](https://github.com/RedIce007/YIERBUBU) 的**非官方个人定制版**，在原项目基础上增加了陪伴气泡、自定义称呼与轻记忆功能（见 `docs/specs/companion-speech.md`）。
- 代码基于 [MIT License](./LICENSE) 开源，原始版权归 RedIce007 所有。分发、修改或再发布时请保留 `LICENSE` 中的版权与许可声明，并注明基于上游项目修改。
- 「一二和布布」角色及相关美术形象的权利归原权利人所有。本项目为非官方同人作品，仅供个人非商业使用，不得用于商业用途，也不得暗示获得官方授权。
- 若相关权利人认为本仓库内容不当，请联系删除。
