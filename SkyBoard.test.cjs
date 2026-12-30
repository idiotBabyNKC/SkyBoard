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
  assert.equal(migrated.version, 2);
  assert.equal(migrated.rules, "");
  assert.equal(migrated.cells[1].note, "选择路线");
  await page.click("#add");
  const inserted = await readBoard(page);
  assert.deepEqual(inserted.cells.map(cell => cell.to), [[1], [2, 4], [3], [4], []]);

  legacy.cells[0].to = [99];
  await chooseFile(page, legacy);
  await page.getByRole("status").filter({ hasText: "无效" }).waitFor();
  assert.deepEqual(await readBoard(page), inserted);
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
  await page.click("#pause");
  assert.equal(await page.textContent("#pause"), "继续");
  await page.click("#resetTime");
  await page.selectOption("#players", "2");
  await page.click("#roll");
  // 两条出边都能选择，直接选择终点，测试不依赖随机点数。
  await page.locator("#playText").getByRole("button", { name: "终点" }).click();
  await page.locator("#turn").filter({ hasText: "获胜" }).waitFor();
  await page.click("#restart");
  assert.equal(await page.textContent("#where"), "格子 01");
  assert.ok(await page.isEnabled("#roll"));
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

