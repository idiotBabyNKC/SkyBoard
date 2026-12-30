/**
 * SkyBoard 浏览器回归测试。测试只操作公开界面和下载文件，不访问应用内部变量。
 *
 * 将本文件放在 SkyBoard.html 旁边。在该目录使用 Node.js 20+ 执行：
 *   npm install --save-dev playwright
 *   npx playwright install chromium
 *   node --test SkyBoard.test.cjs
 *
 * 已安装 Google Chrome 时可以跳过 Chromium 安装，在运行前设置
 * 环境变量 SKYBOARD_BROWSER=chrome。测试使用隔离的临时浏览器上下文。
 * 这些开发依赖仅用于运行测试，直接打开 HTML 无需安装任何东西。
 */
"use strict";

const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const appUrl = pathToFileURL(join(__dirname, "SkyBoard.html")).href;
let browser;

before(async () => {
  browser = await chromium.launch({ channel: process.env.SKYBOARD_BROWSER || undefined });
});

after(async () => {
  await browser?.close();
});

async function openApp(t, viewport = { width: 1366, height: 768 }) {
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(6000);
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, [], "页面不应出现未处理异常");
  });
  await page.goto(appUrl);
  await page.waitForFunction(() => document.getElementById("project").textContent.length > 0);
  return page;
}

async function download(page, format) {
  await page.click("#export");
  const pending = page.waitForEvent("download");
  await page.click("#" + format);
  const file = await pending;
  assert.ok(file.suggestedFilename().endsWith("." + format));
  const chunks = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function readBoard(page) {
  return JSON.parse((await download(page, "json")).toString("utf8"));
}

async function chooseFile(page, data) {
  await page.setInputFiles("#open", {
    name: "board.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data))
  });
}

async function assertRejectedImport(page, draft, candidate) {
  // 每个样例从保存的草稿重新开始，避免复用上一条错误提示，
  // 也避免同一页面密集下载 JSON 时触发 Chromium 的下载限制。
  await page.reload();
  await chooseFile(page, candidate);
  await page.getByRole("status").filter({ hasText: "无效" }).waitFor();
  assert.deepEqual(await readBoard(page), draft);
}

async function createBoard(page, count) {
  await page.click("#new");
  await page.fill("#amount", String(count));
  await page.click("#ok");
}

function fixtureCell(x, to, note = "") {
  return { x, y: 0, c: 0, note, time: 0, to };
}

test("棋盘首尾受保护，插入、删除、撤销、重做正确重编号", async t => {
  const page = await openApp(t);
  await createBoard(page, 2);
  assert.ok(await page.isDisabled("#remove"));
  await page.click("#add");
  const inserted = await readBoard(page);
  assert.deepEqual(inserted.cells.map(cell => cell.to), [[1], [2], []]);

  await page.click("#remove");
  const removed = await readBoard(page);
  assert.deepEqual(removed.cells.map(cell => cell.to), [[1], []]);
  assert.ok(await page.isDisabled("#remove"));
  await page.click("#undo");
  assert.deepEqual(await readBoard(page), inserted);
  await page.click("#redo");
  assert.deepEqual(await readBoard(page), removed);
});

test("规则、尺寸、注释与倒计时在导入和刷新后保持一致", async t => {
  const page = await openApp(t);
  await createBoard(page, 8);
  await page.fill("#rules", "1. 轮流掷骰。\n2. 分叉时自行选路。");
  await page.fill("#note", "测试多行正文和英文换行。Text wrapping. ".repeat(6));
  await page.fill("#cw", "280");
  await page.press("#cw", "Enter");
  await page.click("#timerToggle");
  await page.fill("#min", "1");
  await page.fill("#sec", "12");
  await page.press("#sec", "Tab");

  const saved = await readBoard(page);
  assert.equal(saved.cells[1].time, 72);
  assert.equal(saved.cells[1].w, 280);
  assert.equal(saved.rules, await page.inputValue("#rules"));
  await createBoard(page, 4);
  await chooseFile(page, saved);
  await page.click("#ok");
  assert.deepEqual(await readBoard(page), saved);
  await page.reload();
  assert.deepEqual(await readBoard(page), saved);
});

test("旧版分叉棋盘迁移后，插入只改变首选路线，非法导入保留草稿", async t => {
  const page = await openApp(t);
  const legacy = {
    format: "SkyBoard",
    version: 1,
    title: "旧版棋盘",
    cells: [
      fixtureCell(0, [1]),
      fixtureCell(150, [2, 3], "选择路线"),
      fixtureCell(300, [3]),
      fixtureCell(450, [])
    ]
  };
  await chooseFile(page, legacy);
  await page.click("#ok");
  const migrated = await readBoard(page);
  assert.equal(migrated.version, 5);
  assert.deepEqual(migrated.cells[1].rollTo, {});
  assert.equal(migrated.rules, "");
  assert.equal(migrated.cells[1].note, "选择路线");
  await page.click("#add");
  const inserted = await readBoard(page);
  assert.deepEqual(inserted.cells.map(cell => cell.to), [[1], [2, 4], [3], [4], []]);

  legacy.cells[0].to = [99];
  await assertRejectedImport(page, inserted, legacy);
});

test("从指定格试玩，分叉选择、计时、重开与到达终点", async t => {
  const page = await openApp(t);
  await createBoard(page, 4);
  const board = await readBoard(page);
  board.cells[1].to = [2, 3];
  board.cells[1].time = 30;
  board.rules = "任选路线";
  await chooseFile(page, board);
  await page.click("#ok");
  await page.click("#startHere");
  assert.equal(await page.inputValue("#startAt"), "1");
  assert.equal(await page.locator("#rules").getAttribute("readonly"), "");
  assert.equal(await page.textContent("#pause"), "开始");
  await page.click("#pause");
  assert.equal(await page.textContent("#pause"), "暂停");
  await page.click("#pause");
  assert.equal(await page.textContent("#pause"), "继续");
  await page.click("#resetTime");
  assert.equal(await page.textContent("#pause"), "开始");
  await page.selectOption("#players", "2");
  await page.click("#roll");
  await page.locator("#playText button").first().waitFor();
  assert.ok(await page.isDisabled("#jumpTo"));
  // 两条出边都能选择，直接选择终点，测试不依赖随机点数。
  await page.locator("#playText").getByRole("button", { name: "终点" }).click();
  await page.locator("#turn").filter({ hasText: "获胜" }).waitFor();
  assert.equal((await page.innerText("#roll")).trim(), "玩家 2 掷骰子");
  assert.ok(await page.isEnabled("#roll"));
  await page.click("#restart");
  assert.equal(await page.textContent("#where"), "格子 01");
  assert.ok(await page.isEnabled("#roll"));
});

test("秒数进位后可撤销，导出总时长不超过 99:59", async t => {
  const page = await openApp(t);
  await createBoard(page, 4);
  await page.click("#timerToggle");
  await page.fill("#sec", "60");
  assert.equal(await page.inputValue("#min"), "01");
  assert.equal(await page.inputValue("#sec"), "00");
  assert.equal((await readBoard(page)).cells[1].time, 60);
  await page.click("#undo");
  assert.equal(await page.inputValue("#sec"), "30");
  await page.fill("#min", "2");
  await page.fill("#sec", "125");
  assert.equal(await page.inputValue("#min"), "04");
  assert.equal(await page.inputValue("#sec"), "05");
  await page.fill("#min", "99");
  await page.fill("#sec", "60");
  assert.equal((await readBoard(page)).cells[1].time, 5999);
});

async function jump(page, index) {
  await page.selectOption("#jumpTo", String(index));
  await page.click("#jump");
}

test("跳跃只移动当前玩家，八人轮换后位置保留，跳至终点获胜", async t => {
  const page = await openApp(t);
  // 固定骰子点数为 1，使所有玩家的落点可预测。
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.reload();
  await createBoard(page, 10);
  const original = await readBoard(page);
  await page.click("#play");
  await page.selectOption("#players", "8");
  await jump(page, 4);
  assert.equal(await page.textContent("#where"), "格子 04");
  for (let i = 1; i <= 8; i++) {
    await page.click("#roll");
    await page.locator("#turn").filter({ hasText: "玩家 " + i + " · 本回合任务" }).waitFor();
    assert.equal(await page.textContent("#where"), i === 1 ? "格子 05" : "格子 01");
    if (i === 1) await jump(page, 2);
  }
  await page.click("#roll");
  await page.locator("#where").filter({ hasText: "格子 03" }).waitFor();
  await jump(page, 0);
  assert.equal(await page.textContent("#where"), "起点");
  await jump(page, 9);
  assert.equal(await page.textContent("#turn"), "玩家 1 获胜！");
  assert.ok(await page.isDisabled("#jumpTo"));
  assert.equal((await page.innerText("#roll")).trim(), "玩家 2 掷骰子");
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 02");
  await page.click("#restart");
  assert.equal(await page.textContent("#where"), "起点");
  await page.click("#edit");
  assert.deepEqual(await readBoard(page), original);
});

test("限时格等候手动开始，支持暂停、继续、重置与跳走取消", async t => {
  const page = await openApp(t);
  await page.clock.install();
  await createBoard(page, 5);
  await page.click("#timerToggle");
  await page.fill("#sec", "5");
  await page.press("#sec", "Enter");
  await page.click("#play");
  await jump(page, 1);
  await page.clock.fastForward(7000);
  assert.equal(await page.textContent("#clock"), "00:05");
  await page.click("#pause");
  await page.clock.fastForward(2000);
  await page.click("#pause");
  const paused = await page.textContent("#clock");
  assert.match(paused, /^00:0[1-3]$/);
  await page.clock.fastForward(7000);
  assert.equal(await page.textContent("#clock"), paused);
  await page.click("#pause");
  await page.clock.fastForward(6000);
  assert.equal(await page.textContent("#clock"), "时间到！");
  await page.click("#resetTime");
  await page.clock.fastForward(7000);
  assert.equal(await page.textContent("#clock"), "00:05");
  await page.click("#pause");
  await jump(page, 3);
  assert.ok(await page.isHidden("#timing"));
  await jump(page, 1);
  assert.equal(await page.textContent("#pause"), "开始");
});

test("手机夜间模式下的玩家、出发格和跳跃菜单聚焦后保持深底亮字", async t => {
  const page = await openApp(t, { width: 360, height: 740 });
  await page.click("#theme");
  await page.click("#play");
  for (const id of ["players", "startAt", "jumpTo"]) {
    const field = page.locator("#" + id);
    await field.focus();
    const colors = await field.evaluate(select => {
      return [select, select.options[2]].map(item => {
        const style = getComputedStyle(item);
        return [style.backgroundColor, style.color];
      });
    });
    for (const pair of colors) assert.deepEqual(pair, ["rgb(37, 38, 43)", "rgb(240, 241, 244)"]);
  }
  await page.selectOption("#players", "8");
  await page.selectOption("#startAt", "2");
  await jump(page, 1);
  assert.equal(await page.textContent("#where"), "格子 01");
  assert.ok(await page.locator("#playPanel").evaluate(el => el.scrollWidth <= el.clientWidth));
});

async function setRolls(page, rules) {
  await page.click("#editRolls");
  for (const [face, target] of Object.entries(rules)) {
    await page.getByLabel(face + " 点目标", { exact: true }).selectOption(String(target));
  }
  await page.click("#ok");
}

// 仅控制随机数输入，实际掷骰、移动与落格由界面执行。
async function rollFace(page, face) {
  await page.evaluate(n => { Math.random = () => (n - 0.5) / 6; }, face);
  await page.click("#roll");
  await page.locator("#landingTask:not([hidden]), #roll:enabled, #roll:has-text('已到终点'), #roll:has-text('本局结束')").first().waitFor();
}

test("多人局跳过所有完赛玩家，最后一人连续掷骰，全员到达后才结束", async t => {
  const page = await openApp(t);
  await createBoard(page, 7);
  await setRolls(page, { 6: 6 });
  await page.click("#startHere");
  await page.selectOption("#players", "4");

  // 玩家 1 在首次掷骰前手动跳到终点，玩家 2 正常移动，玩家 3 按点数直达。
  await jump(page, 6);
  assert.equal((await page.innerText("#roll")).trim(), "玩家 2 掷骰子");
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 02");
  await rollFace(page, 6);
  assert.match(await page.textContent("#turn"), /玩家 3 已到终点/);
  assert.equal((await page.innerText("#roll")).trim(), "玩家 4 掷骰子");

  // 玩家 4 沿实线走完；跨过玩家 1，轮回玩家 2。再次掷骰仍由玩家 2 操作。
  await rollFace(page, 5);
  assert.match(await page.textContent("#turn"), /玩家 4 已到终点/);
  assert.equal((await page.innerText("#roll")).trim(), "玩家 2 掷骰子");
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 03");
  assert.equal((await page.innerText("#roll")).trim(), "玩家 2 掷骰子");
  await rollFace(page, 4);
  assert.match(await page.textContent("#turn"), /玩家 2 已到终点/);
  assert.match((await page.innerText("#roll")).trim(), /全员到达/);
  assert.ok(await page.isDisabled("#roll"));
  assert.ok(await page.isDisabled("#jumpTo"));

  await page.click("#restart");
  assert.equal(await page.textContent("#turn"), "玩家 1 的回合");
  assert.ok(await page.isEnabled("#roll"));
  await page.selectOption("#startAt", "6");
  assert.ok(await page.isDisabled("#roll"));
  await page.selectOption("#startAt", "0");
  assert.ok(await page.isEnabled("#roll"));
});

test("多个骰点共用目标，跨格直达时只触发一次，未命中则沿普通路线走", async t => {
  const page = await openApp(t);
  await createBoard(page, 9);
  const original = await download(page, "png");
  await setRolls(page, { 2: 6, 5: 6, 3: 8 });
  assert.equal(await page.locator("#rollLinks button").count(), 2);
  assert.match(await page.textContent("#rollLinks"), /2、5 点 → 格子 06/);
  assert.ok(!(await download(page, "png")).equals(original));
  const board = await readBoard(page);
  assert.deepEqual(board.cells[1].rollTo, { 2: 6, 5: 6, 3: 8 });
  board.cells[6].rollTo = { 2: 8, 5: 8 };
  board.cells[6].time = 9;
  board.cells[2].rollTo = { 4: 8 };
  await chooseFile(page, board);
  await page.click("#ok");
  await page.click("#startHere");
  for (const face of [2, 5]) {
    await rollFace(page, face);
    assert.equal(await page.textContent("#where"), "格子 06");
    assert.equal(await page.textContent("#pause"), "开始");
    await page.click("#restart");
  }
  await rollFace(page, 4);
  assert.equal(await page.textContent("#where"), "格子 05");
  await page.click("#restart");
  await rollFace(page, 3);
  assert.match(await page.textContent("#turn"), /获胜/);
});

test("只有虚线出口时可以掷骰，未命中停留，下一回合仍可命中", async t => {
  const page = await openApp(t);
  await createBoard(page, 4);
  await page.locator("#links button").last().click();
  await setRolls(page, { 6: 2 });
  await page.reload();
  assert.match(await page.textContent("#status"), /路线畅通/);
  await page.click("#startHere");
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 01");
  await rollFace(page, 6);
  assert.equal(await page.textContent("#where"), "格子 02");
});

test("点数跳跃随目标格重编号，删目标只清除相关点数，撤销和清空生效", async t => {
  const page = await openApp(t, { width: 375, height: 810 });
  await createBoard(page, 6);
  await setRolls(page, { 1: 2, 4: 2, 6: 5 });
  const before = await readBoard(page);
  await page.click("#add");
  assert.deepEqual((await readBoard(page)).cells[1].rollTo, { 1: 3, 4: 3, 6: 6 });
  await page.click("#remove");
  assert.deepEqual((await readBoard(page)).cells[1].rollTo, before.cells[1].rollTo);
  await page.locator("#links button").first().click();
  await page.click("#remove");
  assert.deepEqual((await readBoard(page)).cells[1].rollTo, { 6: 4 });
  await page.click("#undo");
  assert.deepEqual((await readBoard(page)).cells[1].rollTo, before.cells[1].rollTo);
  await page.reload();
  await page.click("#editRolls");
  await page.click("#clearRolls");
  await page.click("#dismiss");
  assert.deepEqual((await readBoard(page)).cells[1].rollTo, before.cells[1].rollTo);
  await page.click("#editRolls");
  await page.click("#clearRolls");
  await page.click("#ok");
  assert.deepEqual((await readBoard(page)).cells[1].rollTo, {});
});

test("版本 2 没有点数表也能迁移，错误的点数、类型或目标不替换草稿", async t => {
  const page = await openApp(t);
  await createBoard(page, 5);
  const legacy = await readBoard(page);
  legacy.version = 2;
  for (const cell of legacy.cells) delete cell.rollTo;
  await chooseFile(page, legacy);
  await page.click("#ok");
  const migrated = await readBoard(page);
  assert.equal(migrated.version, 5);
  assert.deepEqual(migrated.cells[1].rollTo, {});
  for (const invalid of [null, [], { 7: 2 }, { 1: 1 }, { 1: 0 }, { 2: 5 }, { 1: "3" }]) {
    const candidate = structuredClone(migrated);
    candidate.cells[1].rollTo = invalid;
    await assertRejectedImport(page, migrated, candidate);
  }
});

function relative(steps, subject = "self", activation = "automatic") {
  return { activation, subject, movement: { type: "relative", steps } };
}

async function setMoveTask(page, who, targets) {
  await page.click("#editLanding");
  await page.selectOption("#landingType", "absolute");
  await page.selectOption("#landingActivation", "manual");
  await page.selectOption("#landingWho", who);
  for (const target of targets) await page.check('#landingTargets input[value="' + target + '"]');
  await page.click("#ok");
}

test("路过和从本格出发不触发，恰好落格才沿原路线多走两步，效果不连锁", async t => {
  const page = await openApp(t);
  await createBoard(page, 8);
  await setRolls(page, { 1: 6 });
  const original = await download(page, "png");
  await page.click("#editLanding");
  await page.selectOption("#landingType", "relative");
  await page.fill("#landingSteps", "2");
  await page.click("#ok");
  await page.reload();
  assert.ok(!(await download(page, "png")).equals(original));
  const board = await readBoard(page);
  assert.deepEqual(board.cells[1].to, [2]);
  assert.deepEqual(board.cells[1].landing, relative(2));
  board.cells[3].landing = relative(2);
  await chooseFile(page, board);
  await page.click("#ok");
  await page.click("#play");
  await rollFace(page, 2);
  assert.equal(await page.textContent("#where"), "格子 02");
  await page.click("#restart");
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 03");
  await page.selectOption("#startAt", "1");
  assert.equal(await page.textContent("#where"), "格子 01");
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 06");
});

test("点数跳到前进格，额外步数允许选路，到终点立即停止", async t => {
  const page = await openApp(t);
  await createBoard(page, 7);
  const board = await readBoard(page);
  board.cells[0].rollTo = { 5: 1 };
  board.cells[1].to = [2, 5];
  board.cells[1].landing = relative(3);
  await chooseFile(page, board);
  await page.click("#ok");
  await page.click("#play");
  await page.evaluate(() => { Math.random = () => 0.75; });
  await page.click("#roll");
  await page.locator("#playText button").filter({ hasText: "格子 05" }).click();
  await page.locator("#turn").filter({ hasText: "获胜" }).waitFor();
  assert.equal(await page.textContent("#where"), "终点");
});

test("任务允许指定玩家和候选目标，移动他人后其正常掷骰，任务不连锁", async t => {
  const page = await openApp(t, { width: 375, height: 812 });
  await createBoard(page, 8);
  await page.click("#theme");
  await setMoveTask(page, "any", [2, 4]);
  const board = await readBoard(page);
  board.cells[4].landing = relative(2);
  board.cells[1].time = 10;
  await chooseFile(page, board);
  await page.click("#ok");
  await page.click("#play");
  await page.selectOption("#players", "3");
  await rollFace(page, 1);
  assert.ok(await page.isHidden("#roll"));
  assert.equal(await page.textContent("#pause"), "开始");
  assert.deepEqual(await page.locator("#taskPlayer option").allTextContents(), ["玩家 1（自己）", "玩家 2", "玩家 3"]);
  assert.deepEqual(await page.locator("#taskTarget option").allTextContents(), ["格子 02", "格子 04"]);
  assert.ok(await page.locator("#playPanel").evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.selectOption("#taskPlayer", "1");
  await page.selectOption("#taskTarget", "4");
  await page.click("#applyLanding");
  assert.ok(await page.isHidden("#timing"));
  assert.equal(await page.textContent("#where"), "格子 01");
  assert.match(await page.textContent("#landingResult"), /玩家 2 → 格子 04/);
  assert.match(await page.textContent("#roll"), /玩家 2 掷骰子/);
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 05");
});

test("固定目标送他人到终点，跳过完赛者，单人无可选对象时不会卡住", async t => {
  const page = await openApp(t);
  await createBoard(page, 6);
  await setMoveTask(page, "other", [5]);
  await page.click("#play");
  await jump(page, 1);
  assert.match(await page.textContent("#landingResult"), /没有可移动/);
  assert.ok(await page.isEnabled("#roll"));
  await page.selectOption("#players", "3");
  await rollFace(page, 1);
  assert.deepEqual(await page.locator("#taskPlayer option").allTextContents(), ["玩家 2", "玩家 3"]);
  assert.ok(await page.isDisabled("#taskTarget"));
  await page.click("#applyLanding");
  assert.match(await page.textContent("#landingResult"), /玩家 2 → 终点.*获胜/);
  assert.match(await page.textContent("#roll"), /玩家 3 掷骰子/);
  await rollFace(page, 1);
  assert.deepEqual(await page.locator("#taskPlayer option").allTextContents(), ["玩家 1"]);
  await page.click("#skipLanding");
  assert.match(await page.textContent("#roll"), /玩家 1 掷骰子/);
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 02");
});

test("仅自己可移至固定格，重新开始清除待处理的任务", async t => {
  const page = await openApp(t);
  await createBoard(page, 6);
  await setMoveTask(page, "self", [3]);
  await page.click("#play");
  await page.selectOption("#players", "2");
  await jump(page, 1);
  await page.click("#restart");
  assert.ok(await page.isHidden("#landingTask"));
  await rollFace(page, 1);
  assert.ok(await page.isDisabled("#taskPlayer"));
  await page.click("#applyLanding");
  assert.equal(await page.textContent("#where"), "格子 03");
  assert.match(await page.textContent("#roll"), /玩家 2 掷骰子/);
});

test("落格目标随插删重编号，删掉最后一个目标会清除效果，可撤销", async t => {
  const page = await openApp(t);
  await createBoard(page, 6);
  await setMoveTask(page, "other", [2, 3]);
  await page.click("#add");
  assert.deepEqual((await readBoard(page)).cells[1].landing.movement.targets, [3, 4]);
  await page.click("#remove");
  await page.locator("#links button").first().click();
  await page.click("#remove");
  assert.deepEqual((await readBoard(page)).cells[1].landing.movement.targets, [2]);
  await page.locator("#links button").first().click();
  await page.click("#remove");
  assert.equal((await readBoard(page)).cells[1].landing, null);
  await page.click("#undo");
  assert.deepEqual((await readBoard(page)).cells[1].landing.movement.targets, [2]);
});

test("版本 3 默认无落格效果，非法步数、玩家范围和目标不替换草稿", async t => {
  const page = await openApp(t);
  await createBoard(page, 5);
  const board = await readBoard(page);
  board.version = 3;
  for (const cell of board.cells) delete cell.landing;
  await chooseFile(page, board);
  await page.click("#ok");
  const migrated = await readBoard(page);
  assert.equal(migrated.version, 5);
  assert.ok(migrated.cells.every(cell => cell.landing === null));
  const absolute = targets => ({ activation: "manual", subject: "any", movement: { type: "absolute", targets } });
  for (const invalid of [
    relative(-301), relative(301), relative(0.5), relative(1, "all"), relative(2, "self", "bad"),
    absolute([]), absolute([1, 1]), absolute([5]),
    ...[[], [0], [1, 1], [9], ["2"]].map(pool => ({ ...relative(-1, "random"), pool }))
  ]) {
    const candidate = structuredClone(migrated);
    candidate.cells[1].landing = invalid;
    await assertRejectedImport(page, migrated, candidate);
  }
});

// 每个场景从新建棋盘生成数据，不读取本机存档。
async function playFixture(page, configure, players = 1) {
  await createBoard(page, 9);
  const board = await readBoard(page);
  configure(board.cells);
  await chooseFile(page, board);
  await page.click("#ok");
  await page.click("#play");
  await page.selectOption("#players", String(players));
}

test("重复掷出 1 可重复后退，两个相反效果不会在一次掷骰内循环", async t => {
  const page = await openApp(t);
  await createBoard(page, 7);
  await page.click("#editLanding");
  await page.selectOption("#landingType", "relative");
  await page.fill("#landingSteps", "-1");
  await page.click("#ok");
  const board = await readBoard(page);
  assert.deepEqual(board.cells[1].landing, relative(-1));
  board.cells[0].landing = relative(1);
  board.cells[2].landing = relative(0);
  await chooseFile(page, board);
  await page.click("#ok");
  await page.click("#play");
  for (let i = 0; i < 3; i++) {
    await rollFace(page, 1);
    assert.equal(await page.textContent("#where"), "起点");
  }
  await rollFace(page, 2);
  assert.equal(await page.textContent("#where"), "格子 02");
  assert.match(await page.textContent("#landingResult"), /原地停留/);
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 03");
});

test("两个玩家走不同分支到同一格，手选对方时只沿对方足迹回退", async t => {
  const page = await openApp(t);
  await playFixture(page, cells => {
    cells[0].to = [1, 3];
    cells[1].to = [4];
    cells[3].to = [4];
    cells[4].landing = relative(-1, "other", "manual");
  }, 2);
  await page.evaluate(() => { Math.random = () => 0.25; }); // 两次都掷出 2。
  for (const route of ["格子 03", "格子 01"]) {
    await page.click("#roll");
    await page.locator("#playText button").filter({ hasText: route }).click();
    await page.locator("#landingTask").waitFor();
    await page.click(route === "格子 03" ? "#skipLanding" : "#applyLanding");
  }
  await page.locator("#roll:enabled").waitFor();
  assert.match(await page.textContent("#landingResult"), /玩家 1 → 格子 03/);
  assert.equal(await page.textContent("#where"), "格子 04");
  assert.match(await page.textContent("#roll"), /玩家 1 掷骰子/);
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 04");
});

test("额外前进可以替另一枚棋子选路，抵达终点会跳过该玩家", async t => {
  const page = await openApp(t);
  await playFixture(page, cells => {
    cells[0].to = [1, 7];
    cells[2].landing = relative(2, "other", "manual");
  }, 3);
  await jump(page, 2);
  await page.selectOption("#taskPlayer", "1");
  await page.click("#applyLanding");
  await page.locator("#playText button").filter({ hasText: "格子 07" }).click();
  await page.locator("#landingResult").filter({ hasText: "玩家 2 → 终点" }).waitFor();
  assert.equal(await page.textContent("#where"), "格子 02");
  await rollFace(page, 1);
  assert.match(await page.textContent("#roll"), /玩家 3 掷骰子/);
});

test("手动跳跃和骰点传送重置回退起点，超出历史只退到最早位置", async t => {
  const page = await openApp(t);
  await playFixture(page, cells => {
    cells[0].rollTo = { 6: 3 };
    cells[3].landing = relative(-3);
    cells[5].landing = relative(-10);
  });
  await rollFace(page, 6);
  assert.equal(await page.textContent("#where"), "格子 03");
  await rollFace(page, 2);
  assert.equal(await page.textContent("#where"), "格子 03");
  await jump(page, 4);
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 04");
  await page.selectOption("#startAt", "2");
  await rollFace(page, 1);
  assert.equal(await page.textContent("#where"), "格子 02");
});

test("随机名单可保存、按实际人数过滤和临时缩小，空名单不能抽取", async t => {
  const page = await openApp(t, { width: 375, height: 812 });
  await createBoard(page, 7);
  await page.click("#editLanding");
  await page.selectOption("#landingType", "relative");
  await page.fill("#landingSteps", "+2");
  await page.selectOption("#landingWho", "random");
  await page.selectOption("#landingActivation", "manual");
  for (const n of [1, 4, 5, 6, 7]) await page.uncheck('#landingPool input[value="' + n + '"]');
  await page.click("#ok");
  await page.reload();
  assert.deepEqual((await readBoard(page)).cells[1].landing, { ...relative(2, "random", "manual"), pool: [2, 3, 8] });
  await page.click("#play");
  await page.selectOption("#players", "3");
  await jump(page, 1);
  assert.deepEqual(await page.locator("#taskPool label").allTextContents(), ["2 号", "3 号"]);
  await page.uncheck('#taskPool input[value="2"]');
  await page.uncheck('#taskPool input[value="3"]');
  assert.ok(await page.isDisabled("#applyLanding"));
  await page.check('#taskPool input[value="3"]');
  await page.click("#applyLanding");
  await page.locator("#roll:enabled").waitFor();
  assert.match(await page.textContent("#landingResult"), /玩家 3 → 格子 02/);
  assert.equal(await page.textContent("#where"), "格子 01");
  assert.ok(await page.locator("#playPanel").evaluate(el => el.scrollWidth <= el.clientWidth));
});

test("自动抽取只移动一名有效玩家，排除完赛者和未参加者", async t => {
  const page = await openApp(t);
  await playFixture(page, cells => {
    cells[1].landing = { activation: "automatic", subject: "random", pool: [2, 3, 8],
      movement: { type: "absolute", targets: [8] } };
  }, 3);
  await page.evaluate(() => { Math.random = () => 0.9; });
  await jump(page, 1);
  assert.match(await page.textContent("#landingResult"), /玩家 3 → 终点.*获胜/);
  await jump(page, 2);
  await jump(page, 1);
  assert.match(await page.textContent("#landingResult"), /玩家 2 → 终点/);
  await jump(page, 2);
  await jump(page, 1);
  assert.match(await page.textContent("#landingResult"), /没有可移动/);
  assert.ok(await page.isEnabled("#roll"));
});

test("旧版 v4 自动前进和手选传送迁移后保留触发方式及候选格", async t => {
  const page = await openApp(t);
  await createBoard(page, 7);
  const legacy = await readBoard(page);
  legacy.version = 4;
  legacy.cells[1].landing = { type: "advance", steps: 2 };
  legacy.cells[3].landing = { type: "move", who: "any", targets: [0, 5] };
  await chooseFile(page, legacy);
  await page.click("#ok");
  const updated = await readBoard(page);
  assert.equal(updated.version, 5);
  assert.deepEqual(updated.cells[1].landing, relative(2));
  assert.deepEqual(updated.cells[3].landing, {
    activation: "manual", subject: "any", movement: { type: "absolute", targets: [0, 5] }
  });
});

test("PNG 不包含计时器，包含规则和当前底色", async t => {
  const page = await openApp(t);
  const original = await download(page, "png");
  assert.equal(original.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  await page.click("#timerToggle");
  assert.deepEqual(await download(page, "png"), original);
  await page.fill("#rules", "第一行\n第二行");
  const annotated = await download(page, "png");
  // PNG 文件头的第 16 和第 20 字节处分别存储宽、高。
  assert.ok(annotated.readUInt32BE(20) > original.readUInt32BE(20));
  await page.click("#theme");
  const dark = await download(page, "png");
  assert.ok(!dark.equals(annotated));
});

test("手机布局可展开、编辑和折叠规则区，偏好设置在刷新后保留", async t => {
  const page = await openApp(t, { width: 390, height: 844 });
  await page.click("#rulesFold");
  await page.fill("#rules", "手机端规则");
  await page.click("#rulesExpand");
  await page.click("#rulesFold");
  assert.equal(await page.isVisible("#rules"), false);
  await page.click("#snap");
  await page.click("#theme");
  await page.reload();
  assert.equal(await page.getAttribute("#snap", "aria-pressed"), "false");
  assert.equal(await page.getAttribute("#theme", "title"), "切换为白底");
  await page.click("#rulesFold");
  assert.equal(await page.inputValue("#rules"), "手机端规则");
});