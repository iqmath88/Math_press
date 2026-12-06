const assert = require("node:assert/strict");
const { mkdir } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium, webkit } = require("playwright-core");

const engine = process.argv[2] === "webkit" ? webkit : chromium;
const url = process.env.MATHPRESS_QA_URL || "http://localhost:4174/";
const output = process.env.MATHPRESS_QA_OUTPUT || "/tmp/mathpress-compact";

async function run() {
  await mkdir(output, { recursive: true });
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  try {
    for (const [width, height] of [[1080, 810], [810, 1080]]) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
      await page.goto(url);
      const design = page.getByRole("button", { name: "التصميم والصناديق", exact: true });
      await design.waitFor();
      assert.equal(await page.locator(".creative-tools").count(), 0);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const dimensions = await page.evaluate(() => {
        const { height: top } = document.querySelector(".topbar").getBoundingClientRect();
        const { height: tabs } = document.querySelector(".rb-strip").getBoundingClientRect();
        const tabList = document.querySelector(".rb-tabs");
        const workspace = document.querySelector(".rb-workspace");
        const measure = node => ({ height: node.getBoundingClientRect().height, width: node.getBoundingClientRect().width });
        const controls = [...tabList.querySelectorAll("button, select")].map(measure);
        return {
          top, tabs, controls,
          tabList: { ...measure(tabList), clientHeight: tabList.clientHeight, scrollWidth: tabList.scrollWidth },
          workspace: workspace && { ...measure(workspace), appearance: getComputedStyle(workspace).appearance }
        };
      });
      if (width > height) assert.ok(dimensions.top + dimensions.tabs <= 110, JSON.stringify(dimensions));
      for (const { height, width } of dimensions.controls) {
        assert.ok(height >= 44 && width >= 44, JSON.stringify(dimensions));
      }
      await page.screenshot({ path: join(output, `${engine.name()}-compact-${width}.png`) });
      const initialStage = await page.locator(".page-stage").boundingBox();
      await design.tap();
      await page.getByRole("button", { name: "مكتبة أنماط الصناديق" }).waitFor();
      const designPanel = page.getByRole("complementary", { name: "خصائص التصميم" });
      const designBox = await designPanel.boundingBox();
      const paperStage = await page.locator(".page-stage").boundingBox();
      assert.ok(designBox && paperStage);
      if (width > height) {
        assert.ok(designBox.x + designBox.width <= paperStage.x + 1, JSON.stringify({ designBox, paperStage }));
        assert.ok(initialStage && Math.abs(initialStage.y - paperStage.y) <= 1, JSON.stringify({ initialStage, paperStage }));
      }
      else assert.ok(designBox.y + designBox.height <= paperStage.y + 1, JSON.stringify({ designBox, paperStage }));
      await page.screenshot({ path: join(output, `${engine.name()}-contextual-design-${width}.png`) });
      await designPanel.getByRole("button", { name: "طي خصائص التصميم" }).tap();
      await page.getByRole("button", { name: "مكتبة أنماط الصناديق" }).waitFor({ state: "hidden" });
      await design.tap();
      await page.getByRole("button", { name: "مكتبة أنماط الصناديق" }).waitFor();
      await design.tap();
      await page.locator(".creative-tools").waitFor({ state: "detached" });
      await page.getByRole("button", { name: "خصائص المستند" }).tap();
      const properties = page.getByRole("complementary", { name: "خصائص المستند" });
      await properties.waitFor();
      const stage = await page.locator(".page-stage").boundingBox();
      const panel = await properties.boundingBox();
      assert.ok(stage && panel && panel.x + panel.width <= stage.x + 1,
        JSON.stringify({ stage, panel }));
      await page.screenshot({ path: join(output, `${engine.name()}-docked-properties-${width}.png`) });
      await properties.getByRole("button", { name: "إغلاق" }).tap();
      await page.getByRole("button", { name: /التبديل إلى الوضع (الداكن|الفاتح)/ }).tap();
      await page.screenshot({ path: join(output, `${engine.name()}-compact-dark-${width}.png`) });
      await page.getByRole("tab", { name: "عرض", exact: true }).tap();
      await page.getByLabel("تكبير العرض").selectOption("width");
      await page.reload();
      await page.getByRole("tab", { name: "عرض", exact: true }).tap();
      assert.equal(await page.getByLabel("تكبير العرض").inputValue(), "width");
      await page.getByRole("button", { name: "وضع التركيز", exact: true }).tap();
      await page.getByRole("button", { name: "إنهاء وضع التركيز" }).waitFor();
      assert.equal(await page.locator(".rb-strip").count(), 0);
      await page.screenshot({ path: join(output, `${engine.name()}-focus-${width}.png`) });
      console.log(engine.name(), width, height, dimensions);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
