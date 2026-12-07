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
      const designTab = page.getByRole("tab", { name: "تصميم", exact: true });
      await designTab.tap();
      const boxGallery = page.getByRole("button", { name: "معرض الصناديق التعليمية", exact: true });
      await boxGallery.waitFor();
      const expanded = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        return { chrome: rect(".ribbon").bottom - rect(".topbar").top,
          tools: rect(".rb-panel").height, gallery: rect(".ribbon-box-gallery").height,
          viewport: window.innerHeight };
      });
      assert.ok(expanded.gallery >= 44 && expanded.gallery <= 48 && expanded.chrome < expanded.viewport * .42,
        JSON.stringify(expanded));
      console.log("expanded chrome", width, height, expanded);
      await designTab.tap();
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
      const source = page.locator(".editor-source .tiptap");
      await source.evaluate(node => node.editor.commands.setContent({ type:"doc", content: [
        {type:"educationBlock",attrs:{kind:"definition"},content:[{type:"paragraph",content:[{type:"text",text:"تعريف هندسي"}]}]},
        {type:"pageBreak"},
        {type:"paragraph",content:[{type:"text",text:"محتوى الصفحة التالية"}]}
      ] }));
      await source.locator('[data-education-block="definition"] p').tap();
      const options = designPanel.locator(".selected-box-properties details");
      await options.first().waitFor();
      await options.evaluateAll(items => items.forEach(item => { item.open = true; }));
      const independent = await page.evaluate(() => {
        const side = document.querySelector(".contextual-design-panel");
        const stage = document.querySelector(".page-stage");
        const heading = side.querySelector(".contextual-design-heading");
        const initial = side.getBoundingClientRect().top;
        stage.scrollTop = 300;
        const afterPage = stage.scrollTop;
        side.scrollTop = 140;
        return { afterPage, stage: stage.scrollTop, side: side.scrollTop,
          top: side.getBoundingClientRect().top, initial, bottom: side.getBoundingClientRect().bottom,
          heading: heading.getBoundingClientRect().top, viewport: window.innerHeight };
      });
      assert.ok(independent.afterPage > 0 && independent.stage === independent.afterPage && independent.side > 0 &&
        Math.abs(independent.initial - independent.top) < 1 && independent.top >= 0 &&
        independent.bottom <= independent.viewport && independent.heading >= independent.top - 1, JSON.stringify(independent));
      await page.screenshot({ path: join(output, `${engine.name()}-contextual-scroll-${width}.png`) });
      await source.evaluate(node => {
        node.editor.commands.clearContent();
        document.querySelector(".page-stage").scrollTop = 0;
      });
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
      await source.evaluate(node => node.editor.commands.setContent({
        type: "doc", content: [
          {type:"paragraph",content:[{type:"text",text:"الصفحة الأولى"}]},
          {type:"pageBreak"},
          {type:"paragraph",content:[{type:"text",text:"الصفحة الثانية"}]}
        ]
      }));
      await properties.getByLabel("حدود مساحة الكتابة").check();
      await page.waitForFunction(() => document.querySelectorAll(".writing-guides > span").length === 2);
      const guideGeometry = await page.evaluate(() => {
        const guides = [...document.querySelectorAll(".writing-guides > span")].map(node => node.getBoundingClientRect());
        const gap = document.querySelector(".editor-source .pg-gap").getBoundingClientRect();
        const stage = document.querySelector(".page-stage");
        const side = document.querySelector(".studio-properties");
        const initial = side.getBoundingClientRect().top;
        stage.scrollTop = 300;
        return { safe: guides[0].bottom <= gap.top && guides[1].top >= gap.bottom,
          stageScroll: stage.scrollTop, sideScroll: side.scrollTop,
          sidebarMoved: side.getBoundingClientRect().top - initial };
      });
      assert.ok(guideGeometry.safe && guideGeometry.stageScroll > 0 && guideGeometry.sideScroll === 0 &&
        Math.abs(guideGeometry.sidebarMoved) < 1, JSON.stringify(guideGeometry));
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
