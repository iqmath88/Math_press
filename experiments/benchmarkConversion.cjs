// Run this on an otherwise idle host against already-built local versions.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { writeFileSync } = require("node:fs");
const { chromium } = require("playwright-core");

const [output, ...inputs] = process.argv.slice(2);
const existing = process.env.MATHPRESS_BENCHMARK_MODE === "existing";
const versions = inputs.map(entry => {
  const [version, url] = entry.split("=", 2);
  assert.ok(version && url, "Each build argument must be VERSION=URL");
  return { version, url };
});

async function run() {
  assert.ok(output && versions.length >= 2,
    "Usage: node experiments/benchmarkConversion.cjs OUTPUT.json vREF=http://localhost:PORT vNEW=http://localhost:PORT");
  const browser = await chromium.launch(process.env.MATHPRESS_CHROMIUM
    ? { executablePath: process.env.MATHPRESS_CHROMIUM } : {});
  const report = { mode: existing ? "existing" : "conversion", browser: browser.version(), warmups: 2, rounds: 20, results: [] };
  try {
    for (const pages of [10, 50, 100]) {
      const content = Array.from({ length: pages }, (_, i) => [
        ...(i ? [{ type: "pageBreak" }] : []),
        ...Array.from({ length: 4 }, () => ({
          type: "paragraph", content: [{ type: "text", text: "لغة عربية مع كتابة تعليمية. ".repeat(5) }],
        })),
      ]).flat();
      if (existing) content[0].content.push({ type: "mathInline", attrs: { latex: "x^2" } });
      const runs = [];
      for (const { version, url } of versions) {
        const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
        await page.goto(url);
        assert.equal((await page.locator(".version").textContent()).trim(), version);
        await page.getByRole("tab", { name: "ملف", exact: true }).click();
        const title = "Performance " + pages;
        const fixture = { format: "mathpress", schemaVersion: 3, id: randomUUID(), title, content: { type: "doc", content } };
        await page.locator('input[accept^=".mathdoc"]').setInputFiles({
          name: "conversion.mathdoc", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(fixture)),
        });
        const root = page.locator(".editor-source .tiptap");
        await page.waitForFunction(({ pages, title }) => document.querySelector(".document-title-input")?.value === title &&
          document.querySelector(".editor-source .tiptap")?.editor?.storage.pagination.pages === pages, { pages, title });
        await page.evaluate(() => document.fonts.ready);
        await root.evaluate(el => { window.benchmarkParagraph = el.editor.state.doc.firstChild; });
        runs.push({ page, root, version, samples: [] });
      }
      for (let i = -2; i < 20; i++) {
        for (let offset = 0; offset < runs.length; offset++) {
          const { page, root, samples } = runs[((i + offset) % runs.length + runs.length) % runs.length];
          await page.bringToFront();
          if (existing) {
            const field = root.locator("math-field").first();
            await root.evaluate(el => {
              const { editor } = el;
              let position;
              editor.state.doc.descendants((node, pos) => {
                if (position === undefined && node.type.name === "mathInline") position = pos;
              });
              const node = editor.state.doc.nodeAt(position);
              if (node.attrs.latex !== "x^2") editor.view.dispatch(editor.state.tr
                .setNodeMarkup(position, undefined, { ...node.attrs, latex: "x^2" }).setMeta("addToHistory", false));
            });
            const focusStart = performance.now();
            await field.click();
            await root.locator("math-field:focus").waitFor();
            const openMs = performance.now() - focusStart;
            await field.evaluate(node => { node.position = node.lastOffset; });
            const inputStart = performance.now();
            await page.keyboard.type("+1");
            await page.waitForFunction(() => document.querySelector(".editor-source math-field")?.value === "x^2+1");
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            const inputMs = performance.now() - inputStart;
            const commitStart = performance.now();
            await page.keyboard.press("Escape");
            const waitForLatex = latex => page.waitForFunction(value => {
              const root = document.querySelector(".editor-source .tiptap");
              const node = root.editor.state.doc.firstChild.content.content.find(node => node.type.name === "mathInline");
              return node?.attrs.latex === value;
            }, latex);
            await waitForLatex("x^2+1");
            const commitMs = performance.now() - commitStart;
            const undoStart = performance.now();
            await page.keyboard.press("Control+z");
            await waitForLatex("x^2");
            const undoMs = performance.now() - undoStart;
            const redoStart = performance.now();
            await page.keyboard.press("Control+Shift+z");
            await waitForLatex("x^2+1");
            const redoMs = performance.now() - redoStart;
            if (i >= 0) samples.push({ openMs, inputMs, commitMs, undoMs, redoMs });
            continue;
          }
          await root.evaluate(el => {
            const editor = el.editor;
            const first = editor.state.doc.firstChild;
            if (!first.eq(window.benchmarkParagraph)) {
              editor.view.dispatch(editor.state.tr.replaceWith(1, first.nodeSize - 1, window.benchmarkParagraph.content)
                .setMeta("addToHistory", false));
            }
            editor.commands.focus(1);
            editor.commands.insertContentAt(1, "$x^2+1");
          });
          await page.waitForFunction(() => document.querySelector(".editor-source .tiptap") === document.activeElement);
          const start = performance.now();
          await page.keyboard.press("$");
          await page.waitForFunction(() => {
            const nodes = document.querySelector(".editor-source .tiptap").editor.state.doc.firstChild.content.content;
            return nodes.some(node => node.type.name === "mathInline" && node.attrs.latex === "x^2+1");
          });
          if (i >= 0) samples.push(performance.now() - start);
        }
      }
      for (const { page, version, samples } of runs) {
        await page.close();
        const stats = measurements => {
          const ordered = [...measurements].sort((a, b) => a - b);
          return { min: ordered[0], median: (ordered[9] + ordered[10]) / 2, p95: ordered[18], max: ordered[19] };
        };
        const metrics = existing ? Object.fromEntries(Object.keys(samples[0]).map(key => [key, stats(samples.map(row => row[key]))]))
          : stats(samples);
        report.results.push({ version, pages, samples, metrics });
      }
      writeFileSync(output, JSON.stringify(report, null, 2));
    }
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
