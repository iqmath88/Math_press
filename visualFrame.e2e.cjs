const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const { readFile, mkdir } = require("node:fs/promises");
const { join } = require("node:path");
const { chromium, webkit, devices } = require("playwright-core");
const engine = process.argv[2] === "webkit" ? webkit : chromium;
const url = process.env.MATHPRESS_QA_URL || "http://127.0.0.1:4174/";
const output = process.env.MATHPRESS_QA_OUTPUT;

(async () => {
  const browser = await engine.launch(engine === chromium && process.env.MATHPRESS_CHROMIUM ? { executablePath:process.env.MATHPRESS_CHROMIUM } : {});
  const options = devices[process.env.MATHPRESS_FRAME_PORTRAIT ? "iPad (gen 7)" : "iPad (gen 7) landscape"];
  if (output) await mkdir(output, { recursive:true });
  const page = await browser.newPage({ ...options, ...(output && engine === chromium && process.env.MATHPRESS_FRAME_VIDEO
    ? {recordVideo:{dir:output}} : {}) });
  try {
    await page.goto(url);
    const button = name => page.getByRole("button", { name, exact:true });
    await page.getByRole("tab", { name:"تصميم", exact:true }).tap();
    await button("تصميم الصفحة").tap();
    const canvas = page.locator(".visual-frame-canvas");
    await page.getByLabel("اسم الأستاذ").fill("الأستاذ علي حسن");
    await page.waitForFunction(() => {
      const viewport = document.querySelector(".visual-frame-scroll[data-fit]");
      const paper = viewport?.querySelector(".academic-preview-sheet");
      return viewport && paper && paper.getBoundingClientRect().height <= viewport.clientHeight;
    });
    await canvas.locator(".pg-footer-num").waitFor();
    if (output) await page.screenshot({path:join(output,`visual-frame-fit-${engine.name()}.png`)});
    await page.getByLabel("تكبير المعاينة").fill(process.env.MATHPRESS_FRAME_PORTRAIT ? ".56" : ".52");
    const badge = canvas.locator("[data-academic-group='header'] .furniture-lead");
    await badge.tap();
    const outline = canvas.locator(".visual-frame-outline");
    await outline.waitFor();
    const measure = () => badge.evaluate(el => {
      const { x,y,width,height } = el.getBoundingClientRect();
      const band=el.closest("[data-academic-group]").getBoundingClientRect();
      return { x,y,width,height, bandHeight:band.height, top:y-band.top,
        model:parseFloat(el.style.height)/100, modelTop:parseFloat(el.style.top)/100 };
    });
    const drag = async (element, dx, dy, start = .5) => {
      await element.scrollIntoViewIfNeeded();
      const rect = await element.boundingBox();
      assert.ok(rect);
      const x = rect.x + rect.width*start, y = rect.y + rect.height/2;
      const expected = await element.getAttribute("data-frame-handle");
      if (expected) {
        const hit = await page.evaluate(({x,y}) => document.elementFromPoint(x,y)?.closest("[data-frame-handle]")?.getAttribute("data-frame-handle"),{x,y});
        assert.equal(hit,expected,`Handle hit test at ${x},${y}`);
      }
      await page.evaluate(() => {
        window.framePointer = {};
        for (const type of ["pointerdown","pointerup"]) document.addEventListener(type, event => {
          window.framePointer[type]=event.clientY;
        }, {once:true,capture:true});
      });
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y+dy,{steps:8});
      await page.mouse.up();
      return page.evaluate(() => window.framePointer.pointerup-window.framePointer.pointerdown);
    };
    const original = await measure();
    await drag(outline.locator("[data-frame-handle='w']"), -30, 0);
    assert.ok((await measure()).width > original.width + 20);
    const baseline = await measure();
    const dy = await drag(outline.locator("[data-frame-handle='s']"), 0, 8);
    const resized = await measure();
    // Geometry uses fractions of the reserved header. A device's CSS scale and
    // layout pixel quantization may differ; the persisted fraction must still be exact.
    const expected = Math.min(baseline.model+dy/baseline.bandHeight,1-baseline.modelTop);
    assert.ok(dy >= 7 && dy <= 9, `Unexpected delivered pointer delta: ${dy}`);
    assert.ok(Math.abs(resized.model-expected)<.00001, JSON.stringify({dy,baseline,resized,expected}));
    // One CSS pixel allows for fractional device positioning and raster layout rounding.
    assert.ok(Math.abs(resized.height-resized.model*resized.bandHeight)<=1);
    assert.ok(resized.height > baseline.height);
    console.log("Frame resize:", JSON.stringify({dy,baseline,resized,expected}));
    await button("تراجع عن التصميم").click();
    assert.ok(Math.abs((await measure()).height-baseline.height)<1);
    await button("إعادة التصميم").click();
    assert.ok(Math.abs((await measure()).model-expected)<.00001);
    const zoom = page.getByLabel("تكبير المعاينة");
    const stableBadge = await badge.elementHandle();
    await zoom.fill(".62");
    await page.getByLabel("محاذاة تلقائية").uncheck();
    await page.getByLabel("وصل الخط بالشارة").check();
    assert.ok(await stableBadge.evaluate(element => element.isConnected));
    await stableBadge.dispose();
    const line = canvas.locator("[data-academic-group='header'] .academic-band-rule");
    const initialLineWidth = await line.evaluate(el=>el.getBoundingClientRect().width);
    await badge.scrollIntoViewIfNeeded();
    const movedFrom = await measure();
    if (engine === chromium) {
      const session = await page.context().newCDPSession(page);
      const x = movedFrom.x + movedFrom.width*.3, y = movedFrom.y + movedFrom.height/2;
      await session.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[{x,y}]});
      for (let step=1; step<=8; step++)
        await session.send("Input.dispatchTouchEvent", {type:"touchMove",touchPoints:[{x:x-3*step,y}]});
      await session.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
      await page.locator(".visual-frame-canvas:not([data-gesturing])").waitFor();
      await canvas.locator("[data-academic-group=header] [data-frame-placed].furniture-lead").waitFor();
      const moved = await measure();
      const steady = await badge.evaluate(el => el.style.left);
      const next = { x: moved.x + moved.width*.3, y: moved.y + moved.height/2 };
      await session.send("Input.dispatchTouchEvent", {type:"touchStart",touchPoints:[next]});
      await session.send("Input.dispatchTouchEvent", {type:"touchMove",touchPoints:[{...next,x:next.x-22}]});
      await page.locator(".visual-frame-canvas[data-gesturing]").waitFor();
      await session.send("Input.dispatchTouchEvent", {type:"touchCancel",touchPoints:[]});
      await page.locator(".visual-frame-canvas:not([data-gesturing])").waitFor();
      await page.waitForFunction(expected => document.querySelector(".visual-frame-canvas .furniture-lead[data-frame-placed]")?.style.left === expected, steady);
      assert.equal(await badge.evaluate(el=>el.style.left),steady);
      await session.detach();
    } else await drag(badge, -24, 0, .3);
    assert.ok((await measure()).x < movedFrom.x - 12);
    assert.ok(await line.evaluate(el=>el.getBoundingClientRect().width) < initialLineWidth - 10);
    await button("تحريك الهوامش").click();
    const margin = canvas.getByRole("button",{name:"الهامش أيمن",exact:true});
    const beforeMargin = parseFloat(await margin.getAttribute("title"));
    await drag(margin,-18,0);
    const afterMargin = parseFloat(await margin.getAttribute("title"));
    assert.ok(afterMargin > beforeMargin);
    if (output) await page.screenshot({path:join(output,`visual-frame-${engine.name()}.png`)});

    await button("تطبيق").tap();
    const placed = page.locator(".editor-source [data-academic-group='header'] .furniture-lead[data-frame-placed]");
    await placed.waitFor();
    const x = await placed.evaluate(el => el.style.left);
    await page.getByText("محفوظ محليًا",{exact:true}).waitFor();
    await page.reload();
    await placed.waitFor();
    assert.equal(await placed.evaluate(el => el.style.left), x);
    await page.getByRole("tab", {name:"ملف",exact:true}).tap();
    const transfer = page.waitForEvent("download");
    await button("تصدير المستند كملف قابل للتحرير").tap();
    const mathdoc = await transfer;
    const bytes = await readFile(await mathdoc.path());
    const saved = JSON.parse(bytes.toString());
    assert.equal(saved.pageFurniture.preset,"academic-frame-visual");
    assert.equal(saved.page.marginsMm.right,afterMargin);
    assert.ok(saved.pageFurniture.academic.header.placement.lead.w > 0);
    // A later move at a different zoom must preserve the document height within one layout pixel.
    assert.ok(Math.abs(saved.pageFurniture.academic.header.placement.lead.h-expected)<.00001);
    if (output) await mathdoc.saveAs(join(output,`visual-frame-${engine.name()}.mathdoc`));
    await page.locator('input[accept^=".mathdoc"]').setInputFiles({name:"visual.mathdoc",mimeType:"application/json",buffer:bytes});
    await page.getByText("تم فتح المستند بنجاح.",{exact:true}).waitFor();
    await button("طباعة / PDF").tap();
    const badgeInPrint = page.locator(".print-sheet header .furniture-lead[data-frame-placed]").first();
    await badgeInPrint.waitFor();
    assert.equal(await badgeInPrint.evaluate(el => el.style.left), x);
    const ratio = await badgeInPrint.evaluate(el => {
      const badge=el.getBoundingClientRect(), sheet=el.closest(".print-sheet").getBoundingClientRect();
      return { right:(badge.right-sheet.left)/sheet.width, y:(badge.top-sheet.top+badge.height/2)/sheet.height };
    });
    await button("تصدير PDF تجريبي").tap();
    const dialog = page.getByRole("dialog", {name:"تصدير PDF نقطي تجريبي"});
    await dialog.getByLabel("الدقة").selectOption("150");
    await dialog.getByRole("button",{name:"إنشاء PDF",exact:true}).tap();
    const link = dialog.getByRole("link",{name:"تنزيل PDF"});
    await link.or(dialog.getByRole("alert")).first().waitFor({timeout:60000});
    assert.deepEqual(await dialog.getByRole("alert").allTextContents(),[]);
    const pdfWait = page.waitForEvent("download");
    await link.click();
    const pdf = await pdfWait;
    const ppm = execFileSync("pdftoppm", ["-r","90","-singlefile",await pdf.path()], {maxBuffer:4*1024*1024});
    const header = /^P6\s+(\d+)\s+(\d+)\s+255\n/.exec(ppm.subarray(0,64).toString("ascii"));
    assert.ok(header);
    const width = Number(header[1]), height = Number(header[2]), y = Math.round(ratio.y * height);
    let paintedRight = 0;
    for (let row = Math.max(0,y-3); row < y+4; row++) for (let col=0;col<width;col++) {
      const pixel = header[0].length + (row*width+col)*3;
      const [r,g,b] = ppm.subarray(pixel,pixel+3);
      if (r>220 && r<247 && g>210 && g<240 && b>236 && b>g+10) paintedRight=Math.max(col,paintedRight);
    }
    assert.ok(Math.abs(paintedRight/width-ratio.right)<.02, `PDF badge edge ${paintedRight/width} differs from preview ${ratio.right}`);
    if (output) await pdf.saveAs(join(output,`visual-frame-${engine.name()}.pdf`));
    console.log("Visual frame manipulation, zoom, undo, reload, MathDoc and PDF:", engine.name());
  } finally {
    const video = page.video();
    await page.close();
    if (video && output) {
      await video.saveAs(join(output,"visual-frame-drag-resize.webm"));
      await video.delete();
    }
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
