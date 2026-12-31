<p align="center"><img src="Assets/AppIcon.png" width="136" alt="dsh-plugin-pet-cursor 图标：黑猫伸爪推着金色毛线球"></p>
<h1 align="center">dsh-plugin-pet-cursor</h1>
<p align="center">桌面萌宠 · DeepSeek Harness &amp; Orca 双宿主单宠伴侣插件（营业 &amp; 玩耍 · 10 种萌宠 · 跨宿主 Agent 7 态聚合）</p>
<p align="center">
  <a href="./README.en.md">English</a> ·
  <a href="https://github.com/liwuhou/dsh-plugin-pet-cursor/releases/latest">下载最新版</a> ·
  <a href="#安装与使用">安装与使用</a> ·
  <a href="#从源码构建">从源码构建</a> ·
  <a href="LICENSE">MIT 许可</a>
</p>

## 预览

<p align="center">
  <img src="Assets/screenshots/01-popover-panel.png" width="49%" alt="DeepSeek Harness 侧栏快捷面板：模式、9 种萌宠（3×3 九宫格）、尺寸与活动范围配置">
  <img src="Assets/screenshots/02-pet-companion.png" width="49%" alt="营业模式萌宠伴侣与侧栏快捷入口">
</p>
<p align="center">
  <img src="Assets/screenshots/03-nine-pets.png" width="99%" alt="9 种内置萌宠：黑猫、橘猫、棕小狗、巴哥犬、腊肠犬、金丝熊仓鼠、灰兔子、美短·可乐、英短·元宝">
</p>

## 安装与使用

### 兼容范围

| 运行环境 | 支持级别 | 说明 |
| --- | --- | --- |
| DeepSeek Harness Desktop `>= 0.2.0`（macOS 14+ Universal `arm64`/`x64`） | 全屏原生 + 窗口内画布 | 默认启用全屏原生伴侣进程（`scope: "screen"`） |
| Orca Desktop `>= 1.4.300`（macOS 14+ / Windows 10/11 `x64`） | 全屏原生 + 原生右侧栏面板 | 同仓提供 `orca-plugin.json`（Manifest v2），联动全机工作区终端/Agent 与底部状态栏胶囊 |
| DeepSeek Harness Desktop `>= 0.2.0`（Windows 10/11 `x64`） | 全屏原生 + 窗口内画布 | 无需 WebView2 或 .NET；受限嵌套 Job Object 下自动切点击穿透红点浮层 |
| macOS `< 14` / Linux / 非 x64 Windows / Web | 仅窗口内画布兜底 | 自动禁用全屏原生选项，平滑切换至 `scope: "window"` |

### 安装插件

1. 前往 [Releases](https://github.com/liwuhou/dsh-plugin-pet-cursor/releases/latest) 下载 `dsh-plugin-pet-cursor-<version>.tgz`（当前版本 `dsh-plugin-pet-cursor-1.7.0.tgz`）。
2. 在 DeepSeek Harness Desktop 中通过本地插件安装 / 插件市场导入该 `.tgz`，或使用 CLI 安装：

```sh
dsh plugin add ./dsh-plugin-pet-cursor-1.7.0.tgz
```

3. Orca Desktop 可直接通过本仓库（含根级 `orca-plugin.json` 与 `Assets/orca-icon.png`）安装，并可与 DeepSeek Harness 同时开启。

### 跨宿主单宠共享与配置迁移（v1.4.0）

同时开启 **Orca** 与 **DeepSeek Harness** 时，共享层 `src/shared/companion-broker.mjs` 会通过本地 IPC（macOS/Linux `0o600` UNIX Socket，Windows Named Pipe）自动选主（Leader/Follower），确保桌面上**始终只有同一只萌宠**：

- **7 态优先级聚合**：`src/shared/state-aggregator.mjs` 实时合成所有在线宿主状态（`waiting_approval > error > tool_running > thinking > streaming > completed > idle`），并支持 `15s` 心跳超时自动清理陈旧槽位与全宿主消音 `ack_alert`。
- **无缝故障接管**：关闭担任 Leader 的宿主时，存活 Follower 经 `120~220ms` 随机抖动退避后原地晋升接管并重拉伴侣；最后一个宿主关闭后伴侣随 EOF 自动退出并恢复系统指针，零常驻孤儿进程。
- **共享 SSOT 配置**：统一持久化于 `~/.pet-cursor/config.json`（原子写 `tmp + rename`）。首次启动若不存在该文件，会自动迁移既有 `$DSH_HOME/pet-cursor.json` 或 Orca `storage` 配置。
- **范围隔离**：单个宿主选择 `scope: "window"` 仅影响其本地窗口画布，不影响其他处于 `scope: "screen"` 的宿主。

### 轻养成三围、商店与快捷护理（v1.7.0）

在 DSH 左下角或 Orca 右侧栏打开萌宠面板。顶部紧凑展示当前宠物的 **体力 / 饱食 / 清洁** 三围状态条与徽章（`✨ 元气 +20%` / `有点饿了` / `该洗澡啦`）。**互动**可切换宠物与模式、一键投喂口粮或使用洗护日用，**商店**分为永久装扮、美味口粮与洗护日用品 3 组，**装扮**可穿戴、替换或摘下，**设置**可查看累计收入明细。10 只宠物分别保有金币、物资库存、衣柜、穿搭、三围和收入余数。只有当前出场的活跃宠物随时间温和衰减，未出场的其余 9 只休息中宠物自动冻结。

- **温和衰减（零死亡、零惩罚焦虑）**：在线营业或玩耍每小时饱食度 `-4.5` 点、清洁度 `-3.0` 点；离线（间隔 `> 120s`）或暂停按在线速率的 `1/4` 极慢衰减，且硬保底绝不低于 `20`。
- **正向「元气满满」Buff（无损小数进位）**：当饱食度与清洁度均 `≥ 70` 时，营业保底、`DSH` 加权 Token、`Orca` Token 增量与活跃保底均享 **`×1.2`（+20%）无损进位加成**；低于 `30` 时不扣除基础收益（保持 `1.0×`），仅在营业 `idle` 空闲时温和提醒。
- **营业模式右键快捷护理**：macOS 与 Windows 营业模式右键菜单新增 **「快捷喂食」** 与 **「快捷护理」**，自动从库存选取最匹配当前缺口的口粮或洗护并立即执行。

| 挂点或用途 | 商品与价格（币） | 规则 |
| --- | --- | --- |
| 头顶 | 圣诞帽 150、小皇冠 225 | 永久拥有，同槽二选一 |
| 眼部 | 酷墨镜 125 | 可与头顶、颈部叠搭 |
| 颈部 | 小领结 100、温暖围巾 188 | 永久拥有，同槽二选一（5 件套合计 788 币） |
| 口粮 | 香脆小鱼干 25、冻干肉肉条 50、美味罐头 60 | 每次消耗 1 份，分别恢复体力 `+35/+75/+90`、饱食 `+30/+65/+95` |
| 洗护日用品 | 柔顺梳毛刷 25、香波泡泡浴 55 | 每次消耗 1 份，分别恢复清洁 `+40/+95`；泡泡浴附带体力 `+15` 并可唤醒 `bellyPant` |

投喂后会有 3.2 秒开心反馈，冻干肉肉条与美味罐头还能让翻肚休息中的宠物提前起身。美味罐头附带金色光环、跳跃爱心、星芒与飘香罐头豪华特效（不遮挡面部）。梳毛刷附带 3.2 秒暖金光轨、木柄软刷与眯眼呼噜，香波泡泡浴附带 3.6 秒彩虹肥皂泡与焕新星芒；饥饿/脏污仅在营业 `idle` 时显示柔和念想气泡或小灰尘绒球，绝不抢占 Agent 忙态/审批/报错或 `bellyPant`。macOS 与窗口画布显示完整特效，Windows 原生版复用预烘焙坐姿/翻滚/欢呼旋转（`frames.bin` 与 `accessories.bin` 零增量）。

- **营业保底**由主宿主统一计时，累计 300 秒（5 分钟）获得 1 币（12 币/小时；元气态等效 `×1.2`），单次最多计入 60 秒。
- **DSH 用量**按输入、输出、推理、缓存写入、缓存读取分别乘以 1、3、2、0.5、0.1。每 10,000 加权有效 Token 获得 1 币，单步最多 5 币，保留最近 512 个去重键。
- **Orca 用量**每 15 秒及完成或空闲时查询最近 50 个会话。初见会话仅登记水位，此后每新增 100,000（10 万）Token 获得 1 币，单次轮询最多 8 币。最近 200 个水位跨重启保留。同一工作区近 30 秒没有真实 Token 增量时，完成工具调用或会话由 `working` 正常转为 `done`/`idle` 可获得 1 币（元气态按 1.2 进位），全局 60 秒冷却。

Orca 的 `history:read` 权限允许查询本机会话元数据，包括可能含首条消息片段的标题。插件仅提取会话 ID、工作区 ID 和 Token 总数用于结算，不保存标题或对话正文。接口不可用或权限被拒时保留营业保底和工具活动收入。账本独立存放于 `~/.pet-cursor/economy.json`，完全兼容 v1.6.0 存档，可通过 `PET_CURSOR_ECONOMY_PATH` 隔离测试。购买、穿脱、投喂与护理立即原子保存，周期收益与衰减合并保存并在退出前写回。开发测试可在设置页 3 秒内连点底部版本号 `v1.7.0` 5 次或设置 `PET_CURSOR_DEV_MODE=1` 开启沙盒模式（支持物资各 `+3（含洗护）`、模拟饿/脏 `20` 与回满三围 `100`），开启时自动备份真实账本并在退出时支持无损还原。

### 客户端快捷面板说明

安装后，DeepSeek Harness 侧栏左下角会新增 **「萌宠」** 按钮（`sidebar.footer.action`），Orca 右侧栏会新增 **「桌面萌宠」** 原生控制面板与底部状态栏胶囊（`pet-status`）。配置默认共享持久化在 `~/.pet-cursor/config.json`（兼容迁移与镜像 `$DSH_HOME/pet-cursor.json`）：

| 配置项 | 键名 | 可选值与默认值 | 说明 |
| --- | --- | --- | --- |
| 模式 | `mode` | **`work`（默认）** / `play` / `paused` | 营业模式（默认）、玩耍模式、暂停（停止绘制与原生伴侣） |
| 宠物角色 | `coat` | **`black`（默认）** / `orange` / `dog` / `pug` / `dachshund` / `hamster` / `rabbit` / `cola` / `yuanbao` / `wubai` | 10 种内置萌宠（2×5 网格），切换后同步骨骼与叫声气泡 |
| 尺寸 | `scale` | `0.55`（小） / **`0.78`（中，默认）** / `1.16`（大） | 控制宠物与互动区域缩放 |
| 活动范围 | `scope` | **`screen`（全屏原生，默认）** / `window`（仅客户端窗口内） | 当前平台不支持原生伴侣时自动禁用 `screen` 并回落到 `window` |
| 低功耗模式 | `lowPower` | `false`（默认） / `true` | 降低动画刷新率（如 `thinking` 由 45 FPS 降至 30 FPS） |
| 保留系统指针 | `keepPointer` | `false`（默认） / `true` | 玩耍模式下强制保留原生指针，兼容未被自动识别的远程桌面软件 |
| 叫声气泡提醒 | `soundBubble` | **`true`（默认）** / `false` | 关闭后 `waiting_approval` 仍保持坐姿与拍爪，不再弹出叫声气泡 |

---

## 核心亮点

### 双模式对比

| 特性 | 营业模式（`work`，默认） | 玩耍模式（`play`） |
| --- | --- | --- |
| 系统指针 | 始终恢复/保留系统原生指针 | 默认红点激光笔光标；拖动推球时暂隐红点，松手立即恢复 |
| 互动方式 | 左键拎起悬空拖拽、单击撸宠冒爱心（同时确认审批提醒）、右键打开菜单 | 追逐红点、左/中/右键拍爪、按住左键推 3D 毛线球、滚轮翻滚、快速晃动转圈 |
| 点击穿透与焦点 | 约 99.9% 区域鼠标穿透，不抢夺当前应用焦点 | 全窗口穿透绘制；底层应用正常响应文字选择与文件拖拽 |
| Agent 状态联动 | 忙时实时同步 7 态动作；闲时自主漫游（观望/坐/伸懒腰/打滚/舔爪），约 45s 后趴下打盹降至 10 FPS | 专注陪玩（静置 1s 坐下、2.2s 打盹），不打断鼠标互动 |
| 远程桌面兼容 | 本身保留系统指针，无冲突 | macOS 自动识别 UU 远程 / 向日葵 / RustDesk 等并保留指针；也可手动开启「保留系统指针」 |
| 安全与崩溃自愈 | 退出或暂停自动释放原生进程与指针 | Windows 受限嵌套 `KILL_ON_JOB_CLOSE` Job Object 下自动切换为点击穿透置顶分层红点浮层（不篡改系统指针）；异常退出时宿主自动降级回 `work` 并持久化，Windows 下额外触发 `--restore` 自愈 |

### 10 种内置萌宠

| ID | 名称 | 叫声气泡 | 特色动画与性格 |
| --- | --- | --- | --- |
| `black` | 黑猫 | `MEOW!` | 默认角色，经典琥珀眼黑猫 |
| `orange` | 橘猫 | `MEOW!` | 暖橘虎斑纹 |
| `dog` | 棕小狗 | `WOOF!` | 垂耳小狗，拎起摇尾张嘴 |
| `pug` | 巴哥犬 | `ARF!` | 卷尾短吻，专属拍爪与翻滚动作 |
| `dachshund` | 腊肠犬 | `WOOF!` | 长身短腿，专属步态与互动动画 |
| `hamster` | 金丝熊仓鼠 | `SQUEAK!` | 思考时鼓腮帮，圆润萌态 |
| `rabbit` | 灰兔子 | `THUMP!` | 双脚蹦跳与跺脚拍爪 |
| `cola` | 美短·可乐 | `MEOW!` | 修长银虎斑、浅豆绿眼、黑框砖粉鼻、经典蝴蝶漩涡斑 |
| `yuanbao` | 英短·元宝 | `MEOW!` | 圆腮大肚丝绒蓝灰、金铜琥珀眼；支持真猫微表情与专属懒猫双模引擎（营业模式 5% 小跑 + 高频随地躺倒/翻肚皮 + 16s 秒睡 150~260s；玩耍模式只走不跑；0～100 体力池 `4.5x` 消耗 / `0.85x` 恢复，慢走约 7.9s 或小跑约 1.9s 后触发柔和翻肚皮吐舌轻喘 `bellyPant` 休息回血，不再切入 `sleep`/`Zzz`） |
| `wubai` | 银渐层·五百 | `MEOW!` | 银渐层英短（烟银背脊、奶白肚皮、粉嫩肉垫、青柠绿眼）；高频真猫微表情与专属活泼易喘双模节奏（营业模式 35% 小跑 + 36s 打盹；玩耍模式可奔跑追逐；0～100 体力池 `2.6x` 消耗 / `1.0x` 恢复，慢走约 13.7s 或狂奔约 3.2s 后触发柔和翻肚皮吐舌轻喘 `bellyPant` 休息回血） |

### 真猫表情系统、柔和轻喘与真实体力机制（v1.5.0）

- **真猫表情预设（`CatExpressions`）**：内置 `squint`、`grumpy`、`wide`、`happy`、`pant`、`blank` 6 种表情预设并叠加镜像耳姿偏移；眼睑随情绪自然倾斜闭合，无悬空眉毛；配套矢量 `steam`、`sweat`、`question` 情绪特效。
- **运行时微表情调度（`ExpressionController`）**：营业模式联动 Agent 状态映射（`thinking` 眯眼、`tool_running` 瞪眼、`waiting_approval` 撇嘴嫌弃、`completed` 开心）；五百拥有更高频的自主微表情切换，且对 `sleep`、`lieDown`、`wake`、`spinFall`、`dangling`、`bellyPant` 等保护动作自动退让、零冲突。
- **柔和翻肚皮轻喘（`bellyPant`）**：呼吸频率放缓至 `1.15 Hz`（约 `0.87s/次`，Windows 端同周期播放），肚皮与胸腹起伏、嘴型舌尖幅度收柔至约原幅度的 30%～35%，无汗滴、无白雾、无悬空眉，仅给 `yuanbao` 与 `wubai` 预烘焙专属 12 帧高色深图集，绝不误切进 `sleep`/`Zzz`。
- **0～100 真实体力池（`StaminaPool`，双模式统一）**：奔跑大幅消耗（基准 `-12.0/s`）、走路与主动动作小幅消耗（`-2.8/s` / `-3.5/s`）、静止/坐立/睡眠/休息较快恢复（`+16.0/s` / `+22.0/s`）；倍率 `yuanbao`（`4.5x / 0.85x`）> `wubai`（`2.6x / 1.0x`）> 其余 8 宠（`1.0x / 1.2x`）；覆盖玩耍与营业自主漫游，体力回至 `92` 且满足最短休息 `2.5s` 后自然起身，Agent 忙态与拎起拖拽可随时抢占累瘫休息。
- **原始鼠标眩晕与激光笔追视（全 10 宠玩耍模式）**：独立基于原始光标轨迹检测快速甩动与画圈（不被 `PlayPacer` 限速吞掉），元宝、五百与全部 10 宠均可触发 `spinFall` 眩晕且不被途中打断成 `bellyPant`；同时放大眼珠追视幅度（精细猫 `3.0 / 2.4`、标准 7 宠 `0.17 / 0.14`）并在玩耍模式实时叠加眼神 + 轻柔头部跟随紧盯真实激光红点（睡眠、趴卧、累瘫、眩晕、拎起时自动退让）。

### Agent 7 态联动映射（按优先级 P1 → P7）

宿主通过 `src/host/agent-tracker.mjs` 聚合多会话事件，营业模式下实时驱动萌宠动作（`Resources/desktop.js` 与 `Resources/roam.js`）：

| 优先级 | 状态 | 触发事件 | 萌宠动作与目标帧率 |
| --- | --- | --- | --- |
| P1 | `waiting_approval` | `approval/asked` 或 `user-questions/request` | 弹出角色专属叫声气泡（关闭 `soundBubble` 时改为坐姿）+ 每 10 秒交替拍爪提醒，单击撸宠或审批完成后解除（60 FPS） |
| P2 | `error` | `agent/error` 或 `turn/end (reason: error)`（持续 3.6s） | `spinFall` 晕头转向跌倒反馈（60 FPS） |
| P3 | `tool_running` | `tool/call`（按 `callId` 引用计数） | 唤出 3D 毛线球，交替抓抱与拍打玩耍（60 FPS） |
| P4 | `thinking` | `turn/start`、`reasoning-delta` 或运行中非流式回合 | `loading` 思考动作（仓鼠会鼓腮帮；45 FPS，低功耗 30 FPS） |
| P5 | `streaming` | `text-delta` 分片（300ms 滑动窗口） | `sit` 安静陪读坐姿（20 FPS） |
| P6 | `completed` | `turn/end (reason: completed)`（持续 2.6s） | `purr360` 开心转圈冒爱心庆祝（60 FPS） |
| P7 | `idle` | 全部会话空闲 | 自主漫游（行走/小跑 + 观望/坐/伸懒腰/打滚/舔爪），约 45s 无操作后趴下进入 10 FPS 省电睡眠 |

---

## 从源码构建

### 插件测试与打包

要求 Node.js（支持 `node --test`）与 `pnpm` / `npm`：

```sh
# 运行全部单元测试
npm test
# 或
node --test test/*.test.mjs

# 打包插件 tarball（亦可用 npm pack）
pnpm pack

# 校验包体积（< 8 MiB 压缩 / < 64 MiB 解压）、路径长度（< 100 B）、无软硬链接及禁用生命周期脚本
node scripts/verify-pack.mjs ./dsh-plugin-pet-cursor-1.7.0.tgz

# Orca 插件只读门禁校验（validate / check / test）
orca plugin validate . --json
orca plugin check . --json
orca plugin test . --json
```

### macOS 原生伴侣与独立桌面应用

要求 macOS 14+ 与 Xcode / Swift 命令行工具：

```sh
# 构建 Universal 二进制 bin/darwin/catcursor 以及独立应用 dist/猫猫光标.app 与 zip
zsh build.sh

# 仅重编插件所需的 Universal 原生伴侣二进制
zsh build.sh --universal-only

# 无界面自检（验证 10 种萌宠、双模式、元宝/五百双模节奏与累瘫动作、7 态联动且不干扰桌面 GUI）
./bin/darwin/catcursor --self-test --resources ./Resources
```

### Windows 原生伴侣与独立桌面应用

要求 Visual Studio 2022（含 C++ 桌面开发工具与 Windows SDK）以及 Node.js：

```powershell
# 编译原生伴侣 dist\native\CatCursor.exe（追加 quick 可复用已烘焙帧数据）
Windows\native\build.cmd

# 完整构建并打包独立版 dist\CatCursor-Windows-x64.zip（同时打印 SHA-256）
.\Windows\build.ps1
```

独立运行说明：

- **手动恢复系统指针**：若异常情况下两个同名进程被同时强杀，按 `Win + R` 运行 `main.cpl` 重新应用指针方案，或在程序目录执行 `.\CatCursor.exe --restore`。
- **性能基准测试**：先退出运行中的程序，执行 `Start-Process .\dist\native\CatCursor.exe -ArgumentList '--benchmark' -Wait`，结果写入当前目录 `benchmark.txt`（不修改系统指针）。
- **macOS 权限自愈**：若解压后 `bin/darwin/catcursor` 缺失可执行位，插件会自动 `chmod 0755`；若插件目录只读，则自动拷贝至 `$DSH_HOME/.pet-cursor/bin/<version>/catcursor` 并赋予可执行权限后启动。

---

## 隐私声明与开源致谢

### 隐私声明

本项目为纯本地桌面工具：仅在本机实时读取必要的鼠标位置、点击与滚动事件用于绘制动画，**不记录任何鼠标轨迹到磁盘，不包含任何遥测统计或联网上传逻辑**。

### 开源致谢

本项目基于上游开源项目 [SpaceX-Vision/CatCursor](https://github.com/SpaceX-Vision/CatCursor)（MIT License）演进与扩展，完整保留原作者版权声明（见 [LICENSE](./LICENSE)）。在此基础上新增与完善了以下能力：

- **10 种内置萌宠**：扩展骨骼与动画绑定并预烘焙全部 10 种角色的多方向帧图集（含金丝熊仓鼠鼓腮帮、灰兔子蹦跳跺脚、美短·可乐、带专属懒猫双模性格的英短·元宝，以及带真猫微表情与翻肚皮哈气累瘫动作 `bellyPant` 的银渐层·五百）。
- **双模式与 Agent 7 态联动**：新增营业/玩耍双模式状态机及基于 Cordis 事件的多会话优先级追踪器。
- **DSH 插件化封装**：提供 `cordis.patch.yml`、Host SSE/REST 接口、侧栏左下角快捷面板与主题自适应对比度样式。
- **跨平台稳健性与兜底**：实现 Windows 嵌套 Job Object 感知与红点浮层降级、异常退出回落 `work` 模式与 `--restore` 自愈、macOS 可执行位自愈，以及非原生环境下的窗口内画布兜底。
