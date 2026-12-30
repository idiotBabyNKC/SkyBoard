# SkyBoard · 飞行棋工坊

[简体中文](#简体中文) · [English](#english)

## 简体中文

SkyBoard 是一个可以离线使用的飞行棋编辑器。你可以给每个格子写任务、设置倒计时、设计分叉路线，再让 1–8 名玩家在同一台设备上轮流掷骰试玩。

[在线体验](https://idiotbabynkc.github.io/SkyBoard/)

<!-- 具体用来干啥你别管。 -->

**直接用浏览器打开 [SkyBoard.html](./SkyBoard.html) 即可使用。** 无需安装依赖、启动服务器或联网。首次打开时会显示一张 20 格的示例棋盘。

### 做一张带分叉的棋盘

1. 点击 **新建**，输入名称，将总格数设为 6。格数包含起点和终点。
2. 选中 **格子 02**，写下“画一只小狗，让大家猜它在做什么”，打开 **倒计时**，设为 30 秒。
3. 按 `C`，依次点击 **格子 01** 和 **格子 03**。原来的 01 → 02 仍会保留，现在可以走两条路线。
4. 在棋盘底部的 **规则与备注** 写下“走到分叉时自行选路，最先到终点的人获胜”。右侧按钮可以放大或收起文本区。
5. 选中 **格子 01**，点击 **从此格试玩**，再点击 **掷骰子**。选择高亮的 02 或 03，重新开始后可试走另一条路线。
6. 点击 **导出 → 保存棋盘**，把可继续编辑的 JSON 存到本地。

> 浏览器只保留最近一份草稿。新建或导入会替换它。换设备、移动 HTML 文件或清理浏览器数据前，请先导出 JSON。

### 编辑棋盘

| 想做什么 | 操作 |
| --- | --- |
| 插入格子 | 选中出发格，点击 **添加格子**。有多个出口时，优先插入通向下一编号的路线，否则使用第一个出口。 |
| 添加独立格子 | 打开 **添加格子** 旁的下拉菜单，选择 **添加独立格子**，再手动连线。 |
| 连接或断开 | 进入连线模式，依次点击出发格和目标格。再次按相同方向操作即可断开。 |
| 安排位置 | 拖动格子进入自由布局。**自动对齐** 控制拖动时是否吸附到其他格子的中心或边缘。 |
| 重新排版 | 在添加菜单中选择 **自动排列**，按编号排成蛇形并保留连线。批量插入多格也会重新排列。 |
| 容纳长注释 | 拖动选中格右下角，或直接输入宽高。启用 **适应文字** 后，高度值表示最小高度，正文会自动换行并撑高格子。 |
| 检查路线 | 点击桌面布局底部的棋盘状态，查看从起点无法到达或无法通向终点的格子。 |
| 切换底色 | 点击左下角的月亮或太阳按钮。PNG 会沿用当前底色。 |

起点和终点不能删除。删除只有一个出口的格子时，编辑器会尝试接续前后路径。删除分叉格后，请检查并重新连接需要保留的路线。

### 按点数跳跃

选中出发格，在 **连接到** 下方点 **设置点数**。例如将 2 点和 5 点都设为格子 08，再将 6 点设为终点，保存后会出现两条紫色虚线箭头，分别标有 **2·5** 和 **6**。PNG 也保留这些标记。

- 每回合只检查掷骰时所在格子的点数规则。命中后直达目标，目标格的落格效果仍会触发。
- 未设置的点数沿普通实线移动。若只有虚线出口，未命中则留在原地，下回合可再掷。
- 点击虚线规则可修改点数。选择 **清空点数设置** 并保存可删除该格全部规则。插入格子后目标自动重编号，删除目标只清除指向它的点数。
- 路线检查统计实线和虚线的连通性，不能保证某个骰点组合一定可达终点。

### 落格效果

选中格子，打开 **落格效果 → 设置效果**。保留原有实线和骰点跳跃，每格可配置一个效果。

1. **移动方式**。相对移动接受 −300 到 300 的整数。输入 `+3` 前进三格，`-2` 后退两格，`0` 原地停留且不跳过下一回合。直接传送可勾一个固定目标或多个候选格。
2. **移动对象**。选「仅自己」「手选其他玩家」「手选任意玩家（含自己）」或「从候选名单随机抽一人」。手选时按试玩编号选一枚棋子。随机模式下在编辑器勾选 1–8 号中的候选人，系统排除未参加者和已完赛者，再等概率抽取一人。无人符合时跳过。
3. **触发方式**。自动执行会等待必要的选人、选格或选路操作。手动确认适合需要完成任务的格子，可以跳过，也可以在随机抽取前进一步缩小名单。

**分叉与后退**。前进沿普通实线走，分叉由当前回合玩家选路。每枚棋子独立记录走过的路线，不需要主路线。A 指定 B 后退时，沿 B 实际走过的路退，最多退到出发格或最近一次传送的落点。手动跳跃、按点数跳跃和直接传送都会重置该棋子的记录。移动 B 不会改变 A 的轮次，抵达终点的玩家退出轮换。

**重复触发**。从 04 掷出 1，落在设有 `-1` 的 05 后回到 04。下一次再掷出 1，仍会触发。掷出 2 路过 05 时，直接停在 06。每次掷骰或手动跳跃最多触发一次落格效果，避免两个格子在没有新输入时反复互跳。开局、路过、未命中且原地未动都不触发。

### 试玩规则

- 点击顶部 **试玩** 从起点出发，也可以在试玩面板中更换出发格。更换人数或出发格会重新开始整局。
- 掷出 1–6 点，未命中跳跃时沿实线逐步移动。遇到分叉时，点击高亮格子或面板中的目标按钮。到达终点无需用完剩余步数。
- 最先到达终点的玩家获胜。已到达的棋子留在终点，之后自动跳过这些玩家。只剩一人时可以连续掷骰，直到全员到达才结束。点击 **重新开始** 可让所有玩家回到出发格。
- 选择 **跳跃目标**，点击 **跳跃**，当前玩家即可直达任意其他格，包括起点和终点。跳跃不改变连线，只有跳到终点才会让该玩家退出轮换。掷骰移动和分叉选路时需先完成当前操作。
- 落在限时格或从限时格出发时，点击 **开始** 才会计时。可以暂停和继续。**重置** 会恢复原时长并等待手动开始。编辑时每 60 秒自动进 1 分钟，上限 99 分 59 秒。
- 停在没有出口的普通格时，该玩家下回合从本局选定的出发格重新出发。
- 格子注释和全局规则供玩家阅读。写入“再掷一次”等文字不会自动执行对应动作。

试玩进度只保留在当前页面。网页不会上传棋盘、点数或玩家位置。共用同一浏览器配置的人可能看到自动保存的棋盘草稿。

### 保存与分享

| 格式 | 用途 | 包含内容 |
| --- | --- | --- |
| JSON | 备份、分享、继续编辑 | 名称、布局、配色、连线、注释、倒计时设置和全局规则。通过 **导入** 重新打开。 |
| PNG | 打印或分享静态棋盘 | 完整棋盘与规则，隐藏计时器、棋子和编辑标记。固定高度下放不下的注释会在图下按编号列全。 |

JSON 保存棋盘设计，不保存当前玩家位置、剩余时间或撤销记录。要把棋盘交给朋友试玩，请同时发送 HTML 和 JSON，让对方打开 HTML 后导入 JSON。

### 快捷键

| 按键 | 操作 |
| --- | --- |
| `V` / `H` / `C` | 选择格子 / 平移画布 / 连接格子 |
| `F` | 将完整棋盘缩放到可视区域 |
| `Esc` | 退出连线或关闭菜单 |
| `Alt` + 拖动 | 暂时关闭吸附，macOS 使用 `Option` |
| `Delete` / `Backspace` | 删除选中的普通格 |
| `Ctrl+Z` / `Ctrl+Shift+Z` | 撤销 / 重做，macOS 可用 `⌘` 代替 `Ctrl` |

鼠标滚轮可缩放，拖动画布空白处可平移。输入文字时，棋盘快捷键暂停。

### 棋盘文件格式

当前导出版本为 `5`，支持导入版本 `1` 至 `4`。第 4 版保留原有自动前进和手动传送规则，更早版本默认无落格效果。下面是一份可以直接保存为 `example.json` 并导入的棋盘。起点可以选择先到限时任务格，也可以直接前往终点。

```json
{
  "format": "SkyBoard",
  "version": 5,
  "title": "两条路线",
  "flow": false,
  "rules": "任选一条路线，先到终点者获胜。",
  "cells": [
    {
      "x": 100, "y": 200, "w": 184, "h": 116, "auto": true,
      "c": 2, "note": "", "time": 0, "to": [1, 2]
    },
    {
      "x": 330, "y": 70, "w": 184, "h": 116, "auto": true,
      "c": 3, "note": "说出三种蓝色的物品", "time": 15, "to": [2]
    },
    {
      "x": 560, "y": 200, "w": 184, "h": 116, "auto": true,
      "c": 6, "note": "", "time": 0, "to": []
    }
  ]
}
```

**格子的编号取决于数组位置。** `cells[0]` 是起点，最后一项是终点。`to` 中的数字是目标格的数组下标。手动调整数组顺序时必须同步修改连线。

| 字段 | 含义与限制 |
| --- | --- |
| `title`、`rules` | 名称非空，最多 40 字符。规则最多 6000 字符，省略时默认为空。 |
| `flow` | `true` 表示自动排列，`false` 表示自由布局。拖动吸附开关单独保存在浏览器中。 |
| `cells`、`to` | 2–300 格，全盘最多 3000 条有向连接。允许环路，禁止自连、重复连接、连入起点或从终点出发。 |
| `rollTo` | 可选，例如 `{"2": 4, "5": 4}`。键为 1–6 的点数字符串，值为目标格下标。与普通连接共用起终点限制，相同目标合并计为一条虚线。 |
| `landing` | 可省略或为 `null`。例如 `{"activation":"manual","subject":"other","movement":{"type":"relative","steps":-2}}`。触发方式为 `manual` 或 `automatic`，对象为 `self`、`other`、`any` 或 `random`。随机时另设 `pool` 为不重复的玩家编号，如 `[2,4]`。传送使用 `"movement":{"type":"absolute","targets":[0,2]}`，目标为从 0 开始的格子下标。两种列表均不可为空或重复。终点不可设置效果。 |
| `x`、`y` | 格子中心的逻辑像素坐标，向右、向下为正。 |
| `w`、`h`、`auto` | 宽度 128–1000，高度 72–2000，均为整数。`auto` 开启时，实际高度可超过设定值。 |
| `c` | 调色板下标 0–6，依次为中性、天蓝、薄荷、柠黄、蜜桃、香芋、橘色。 |
| `note`、`time` | 正文最多 1200 字符。倒计时为 0–5999 的整数秒，0 表示关闭。 |

导入文件上限为 4,000,000 字节。字符长度按 JavaScript 字符串的 UTF-16 代码单元计数。

### 开发与维护

[SkyBoard.html](./SkyBoard.html) 包含全部样式、界面模板和内联 JavaScript 模块。无需构建，修改后刷新页面即可。可在源文件中搜索以下章节编号或函数名。

| 修改目标 | 章节 | 入口 |
| --- | --- | --- |
| 数据约束、默认值、旧版迁移 | 01–02 | `LIMITS`、`createBoard`、`decodeBoard`、`decodeCell` |
| 连线与增删格 | 02 | `allowedEdge`、`rollGroups`、`insertCells`、`deleteCell`、`traverseGraph` |
| 文字换行、尺寸与布局 | 03 | `wrapText`、`measureCell`、`arrangeCells`、`resolveOverlaps` |
| 草稿、撤销与重做 | 04 | `commitEdit`、`pushUndo`、`restoreHistory` |
| 缩放、连线几何与绘制 | 05–07 | `fitBoard`、`edgeGeometry`、`drawCell`、`drawBoard` |
| 编辑面板、拖动和快捷键 | 08–09 | `refreshEditor`、`previewCellDrag`、`onKeyDown` |
| 导入、图片排版和导出 | 10 | `importBoard`、`measureExport`、`drawAppendices`、`exportImage` |
| 回合、分叉与计时 | 11 | `nextRoller`、`rollDie`、`resolveRoll`、`advanceTurn`、`finishTurn`、`jumpToCell`、`prepareClock` |
| 落格效果 | 02、08、11 | `decodeLanding`、`remapLanding`、`editLanding`、`landOnCell`、`settleLandingTask`、`executeLanding`、`teleport` |
| 事件注册与初始化 | 12 | `bindEditor`、`bindCanvas`、`bindPlay`、`start` |

新增持久化字段时，依次更新类型注释、创建函数、导入校验和旧文件默认值。只有 `board` 写入 JSON。浏览器草稿键沿用 `skyboard.v1`，与 JSON 版本号独立。

#### 运行回归测试

仅开发测试需要 Node.js 20+ 和 Playwright。将 [SkyBoard.test.cjs](./SkyBoard.test.cjs) 与 HTML 放在同一目录，在该目录运行以下命令。

```sh
npm install --save-dev playwright
npx playwright install chromium
node --test SkyBoard.test.cjs
```

如果已安装 Google Chrome，可以跳过上面的 Chromium 安装步骤。在 PowerShell 中这样指定浏览器并运行测试。

```powershell
$env:SKYBOARD_BROWSER = "chrome"
node --test SkyBoard.test.cjs
```

测试使用隔离的浏览器上下文，通过界面和下载文件检查增删格、撤销重做、存档兼容性、分叉试玩、点数跳跃、前进与原路后退、手选与随机抽取玩家、倒计时、PNG 导出及手机布局。

### 致谢

SkyBoard 由 Nicholas Zhang 构思与设计。项目开发过程中广泛使用了 OpenAI 的 ChatGPT（Codex）6.3 Astra，用于代码生成、功能实现、重构、测试及文档编写。

<!-- GPT大人神力 -->

[返回中文顶部](#简体中文) · [Read in English](#english)

---

## English

SkyBoard is an offline editor for roll-and-move board games. Write a task on each space, add countdowns, and connect spaces to create branching routes. Up to eight players can take turns on one device.

[Live Demo](https://idiotbabynkc.github.io/SkyBoard/)

**Download [SkyBoard.html](./SkyBoard.html) and open it in your browser.** No installation, server, or internet connection is required. The first time you open the app, you'll see a 20-space example board.

The interface is in Chinese. This guide includes the Chinese button labels so you can find each control.

### Build a board with two routes

1. Click **新建** (New). Name the board and enter **6** for the total number of spaces, including Start and Finish.
2. Select **02** and enter “Draw a dog and have everyone guess what it’s doing.” Turn on **倒计时** (Countdown) and set it to 30 seconds.
3. Press `C`, then click **01** followed by **03**. This adds a shortcut from 01 to 03 while keeping the existing path from 01 to 02.
4. In **规则与备注** (Rules and notes) below the board, enter “Choose either route at a fork. The first player to reach Finish wins.” Use the buttons on the right to enlarge or collapse the panel.
5. Select **01**, click **从此格试玩** (Play from here), then click **掷骰子** (Roll). Choose the highlighted 02 or 03. Restart to try the other route.
6. Choose **导出 → 保存棋盘** (Export → Save board) to download an editable JSON file.

> The browser keeps one local draft. Creating or importing a board replaces it. Export a JSON backup before switching devices, moving the HTML file, or clearing browser data.

### Edit the board

| Task | How to do it |
| --- | --- |
| Insert a space | Select a space and click **添加格子** (Add space). The editor inserts it along the route to the next numbered space if one exists. Otherwise, it uses the first outgoing connection. |
| Add an unconnected space | Open the arrow menu beside **添加格子** and choose **添加独立格子**. Connect the new space manually. |
| Connect or disconnect spaces | Press `C`, click the source, then click the destination. Repeat in the same direction to remove that connection. |
| Move and align spaces | Drag a space to switch to free layout. **自动对齐** (Snap) aligns a space with nearby centers or edges as you drag. |
| Reorganize the board | Choose **自动排列** (Auto-arrange) from the add menu. Spaces follow a winding path in numerical order and keep their connections. Inserting several spaces at once also rearranges the board. |
| Fit long notes | Drag the lower-right handle or enter the width and height. With **适应文字** (Fit text) enabled, the height becomes a minimum. Text wraps and the space grows as needed. |
| Check routes | On desktop, click the status indicator below the board to find spaces unreachable from Start or unable to reach Finish. |
| Change the background | Click the moon or sun in the lower-left corner. PNG exports use the selected background. |

Start and Finish cannot be deleted. When you remove a space with one exit, the editor tries to reconnect the route through that exit. After deleting a fork, check the routes and reconnect any paths you want to keep.

### Jump on a dice roll

Select the starting space for the rule and click **设置点数** (Set rolls) below the ordinary connections. Assign 2 and 5 to space 08, then 6 to Finish. Save to see two purple dashed arrows labeled **2·5** and **6**. The PNG includes the same labels.

- Each roll checks the dice rules only on the space where the player rolled. A match moves the player directly to the destination, where a landing effect can still apply.
- Unassigned rolls follow solid arrows. If the space has only dashed exits, an unmatched roll leaves the player there until their next turn.
- Click a rule to edit it. **清空点数设置** (Clear rolls) followed by Save removes that space’s rules. Insertion renumbers targets. Deleting a destination clears only the rolls pointing to it.
- The route checker considers both types of connections. It checks graph connectivity without simulating dice outcomes.

### Landing effects

Select a space and open **落格效果 → 设置效果** (Landing effects → Set effect). Each space can have one effect alongside its paths and dice rules.

1. **Movement**. Enter an integer from −300 to 300. Use `+3` to advance three spaces, `-2` to retrace two steps, or `0` to stay put and keep your next turn. For a teleport, select one fixed destination or several options.
2. **Player**. Move yourself, pick another player by number, pick anyone including yourself, or draw one player at random. For a draw, check eligible numbers from 1 to 8 in the editor. Each participating, unfinished player on the list has an equal chance. An empty eligible list skips the effect.
3. **Activation**. Automatic effects wait for required player, destination, or route choices. Manual effects allow the active player to confirm or skip a task and narrow the candidate list before a draw.

**Forks and backtracking**. The active player chooses a solid path at forks. Each piece records its own moves. If A moves B backward, B retraces B’s own path up to the starting space or last teleport. Manual jumps, dice jumps, and teleports reset that piece’s history. Turn order stays the same, with finished players skipped.

**Repeated rolls**. If 05 moves you back one step, rolling 1 from 04 sends you back to 04. Rolling 1 again repeats the effect. Rolling 2 passes through 05 and ends on 06. Each roll or manual jump triggers at most one landing effect, so spaces cannot bounce pieces back and forth automatically. Starting on a space, passing through, or staying put after a missed roll does not trigger its effect.

### Play a game

- Click **试玩** (Play) to begin at Start, or choose another starting space in the play panel. Changing the player count or starting space restarts the game for everyone.
- Roll 1–6 and follow the solid arrows unless a jump applies. At a fork, click a highlighted space or a destination button. Reaching Finish ends movement even if there are steps left.
- The first player to reach Finish wins. Finished pieces stay there and their players skip all subsequent turns. The last remaining player can roll repeatedly. The game ends when everyone reaches Finish. Press **重新开始** (Restart) to bring everyone back to the starting space.
- Choose a destination and press **跳跃** (Jump) to move the current player directly to any other space, including Start and Finish. Jumping preserves the connections and keeps the player in rotation unless they reach Finish. Complete any pending dice movement or route choice first.
- On a timed space, including the starting space, press **开始** (Start) to begin the countdown. Use **暂停** (Pause) and **继续** (Resume) as needed. **重置** (Reset) restores the duration and waits for you to start again. The editor carries every 60 seconds into a minute, up to 99:59.
- If a player lands on a dead end, they return to the chosen starting space at the beginning of their next turn.
- Players interpret notes and rules themselves. For example, writing “Roll again” does not trigger an extra roll automatically.

Play sessions stay in the current tab. SkyBoard does not upload boards, rolls, or player positions. People sharing the same browser profile may see the saved draft.

### Save and share

| Format | Use | What the file contains |
| --- | --- | --- |
| JSON | Back up, share, or continue editing | Board name, layout, colors, connections, notes, timer settings, and rules. Reopen it with **导入** (Import). |
| PNG | Print or share a static board | The full board and rules, with timers, player pieces, and editing marks hidden. Notes that overflow fixed-height spaces appear in full below the board, indexed by space number. |

JSON saves the board design. Player positions, remaining time, and undo history are temporary. To share a playable board, send both the HTML and JSON files. The recipient opens the HTML file and imports the JSON.

### Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `V` / `H` / `C` | Select spaces / pan the canvas / connect spaces |
| `F` | Fit the whole board in view |
| `Esc` | Exit connection mode or close a menu |
| `Alt` + drag | Temporarily disable snapping. Use `Option` on macOS. |
| `Delete` / `Backspace` | Remove the selected space, except Start or Finish |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / redo. On macOS, use `⌘` in place of `Ctrl`. |

Use the mouse wheel to zoom and drag empty canvas to pan. Board shortcuts are suspended while you type in a text field.

### Board file format

SkyBoard exports version `5` and accepts versions `1` through `4`. Version 4 retains automatic advances and manual teleports. Earlier boards default to no effects. Save the following example as `example.json` and import it. At Start, choose between a timed challenge and a direct route to Finish.

```json
{
  "format": "SkyBoard",
  "version": 5,
  "title": "Two routes",
  "flow": false,
  "rules": "Choose a route. The first player to reach Finish wins.",
  "cells": [
    {
      "x": 100, "y": 200, "w": 184, "h": 116, "auto": true,
      "c": 2, "note": "", "time": 0, "to": [1, 2]
    },
    {
      "x": 330, "y": 70, "w": 184, "h": 116, "auto": true,
      "c": 3, "note": "Name three blue objects.", "time": 15, "to": [2]
    },
    {
      "x": 560, "y": 200, "w": 184, "h": 116, "auto": true,
      "c": 6, "note": "", "time": 0, "to": []
    }
  ]
}
```

**Array order determines space numbers.** The first entry, `cells[0]`, is Start. The last entry is Finish. Each number in `to` is the array index of a destination. If you reorder entries by hand, update all affected connections.

| Field | Meaning and limits |
| --- | --- |
| `title`, `rules` | The title must be nonempty and at most 40 characters. Rules allow up to 6,000 characters and default to an empty string when omitted. |
| `flow` | `true` enables automatic layout. `false` preserves free positioning. The browser stores the snapping preference separately. |
| `cells`, `to` | 2–300 spaces and up to 3,000 directed connections. Cycles are allowed. Self-links, duplicate connections, routes into Start, and routes out of Finish are invalid. |
| `rollTo` | Optional map such as `{"2": 4, "5": 4}`. Keys are roll strings from 1 to 6. Values are target indices with the same endpoint restrictions as ordinary links. Rolls sharing a destination count as one dashed connection. |
| `landing` | Optional, defaults to `null`. Example `{"activation":"manual","subject":"other","movement":{"type":"relative","steps":-2}}`. Use `manual` or `automatic` with `self`, `other`, `any`, or `random`. Random selection requires a one-based player list such as `"pool":[2,4]`. Teleports use zero-based space indices such as `"movement":{"type":"absolute","targets":[0,2]}`. Lists must be nonempty with no duplicates. Finish cannot have an effect. |
| `x`, `y` | Center coordinates in logical pixels, increasing to the right and downward. |
| `w`, `h`, `auto` | Integer width of 128–1,000 and height of 72–2,000. With `auto` enabled, the rendered height may exceed the configured value. |
| `c` | Palette index from 0 to 6, in order of neutral, sky blue, mint, lemon, peach, lavender, and orange. |
| `note`, `time` | Up to 1,200 characters per note. The timer accepts an integer from 0 to 5,999 seconds. Zero disables it. |

The import limit is 4,000,000 bytes. Text limits count UTF-16 code units, as JavaScript strings do.

### Development and maintenance

[SkyBoard.html](./SkyBoard.html) contains all styles, UI templates, and an inline JavaScript module. Edit the file and reload it in a browser. No build step is required. Search the source for a section number or function name to find the relevant code.

| Area | Sections | Entry points |
| --- | --- | --- |
| Validation, defaults, and migrations | 01–02 | `LIMITS`, `createBoard`, `decodeBoard`, `decodeCell` |
| Connections, insertion, and deletion | 02 | `allowedEdge`, `rollGroups`, `insertCells`, `deleteCell`, `traverseGraph` |
| Text wrapping, sizing, and layout | 03 | `wrapText`, `measureCell`, `arrangeCells`, `resolveOverlaps` |
| Drafts, undo, and redo | 04 | `commitEdit`, `pushUndo`, `restoreHistory` |
| Zoom, path geometry, and drawing | 05–07 | `fitBoard`, `edgeGeometry`, `drawCell`, `drawBoard` |
| Editor controls, dragging, and shortcuts | 08–09 | `refreshEditor`, `previewCellDrag`, `onKeyDown` |
| Import, image layout, and export | 10 | `importBoard`, `measureExport`, `drawAppendices`, `exportImage` |
| Turns, route choices, and countdowns | 11 | `nextRoller`, `rollDie`, `resolveRoll`, `advanceTurn`, `finishTurn`, `jumpToCell`, `prepareClock` |
| Landing effects | 02, 08, 11 | `decodeLanding`, `remapLanding`, `editLanding`, `landOnCell`, `settleLandingTask`, `executeLanding`, `teleport` |
| Event binding and startup | 12 | `bindEditor`, `bindCanvas`, `bindPlay`, `start` |

When adding a persistent field, update the type documentation, creation functions, import validation, and defaults for older files. Only `board` is serialized to JSON. The browser keeps the storage key `skyboard.v1` independently of the file format version.

#### Run the regression tests

Only development tests require Node.js 20+ and Playwright. Put [SkyBoard.test.cjs](./SkyBoard.test.cjs) next to the HTML file and run these commands from that directory.

```sh
npm install --save-dev playwright
npx playwright install chromium
node --test SkyBoard.test.cjs
```

If Google Chrome is already installed, you can skip the Chromium installation step. After installing Playwright, run the following in PowerShell.

```powershell
$env:SKYBOARD_BROWSER = "chrome"
node --test SkyBoard.test.cjs
```

The tests run in isolated browser contexts. They use the interface and downloaded files to check space insertion and deletion, undo and redo, file compatibility, branching routes, dice jumps, forward movement and backtracking, manual and random player selection, timers, PNG export, and the mobile layout.

### Acknowledgments

SkyBoard was conceived and designed by Nicholas Zhang. OpenAI's ChatGPT (Codex) 6.3 Astra was used extensively for code generation, implementation, refactoring, testing, and documentation.

[返回中文](#简体中文) · [Back to English](#english)