// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import html from "./index.html?raw";

const source = html.match(/<script>([\s\S]*?)<\/script>/)![1];
const shell = html.match(/<body>([\s\S]*?)<script>/)![1];
const panel = () => document.getElementById("mp-startup")!;
const status = () => document.getElementById("mp-startup-status")!;
const detail = () => document.getElementById("mp-startup-detail")!;

describe("independent startup shell", () => {
  beforeEach(() => {
    document.body.innerHTML = shell;
    vi.useFakeTimers();
    history.replaceState({}, "", "/");
  });
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    delete window.mathpressStartup;
  });

  function boot() { new Function(source)(); return window.mathpressStartup!; }

  it("shows progress, then hides itself without touching the editor", () => {
    const monitor = boot();
    monitor.stage("module-loading");
    monitor.stage("library-read");
    expect(status().textContent).toContain("قراءة المستندات");
    monitor.stage("editor-init");
    monitor.stage("ready");
    expect(panel().hidden).toBe(true);
    expect(document.getElementById("root")!.hidden).toBe(false);
    monitor.fail("runtime-error");
    expect(panel().hidden).toBe(true);
    monitor.fail("render-error");
    expect(panel().hidden).toBe(false);
    expect(detail().textContent).toContain("render-error");
  });

  it("reports a missing module and keeps the failure available", () => {
    const monitor = boot();
    monitor.metadata("0.9.0-alpha.7", "test-build");
    monitor.stage("module-loading");
    monitor.fail("module-load");
    monitor.stage("ready");
    expect(panel().hidden).toBe(false);
    expect(detail().textContent).toContain("module-load");
    expect(detail().textContent).toContain("test-build");
  });

  it("offers recovery after a slow boot without falsely claiming failure", () => {
    const monitor = boot();
    monitor.stage("library-read");
    vi.advanceTimersByTime(30000);
    expect(document.getElementById("mp-startup-title")!.textContent).toContain("بطيء");
    expect(detail().textContent).toContain("library-read");
    monitor.stage("ready");
    expect(panel().hidden).toBe(true);
  });

  it("stays in diagnostic mode without invoking the editor or storage", () => {
    history.replaceState({}, "", "/?mp-recovery=1");
    const monitor = boot();
    expect(monitor.recovery).toBe(true);
    monitor.stage("ready");
    expect(panel().hidden).toBe(false);
    expect(document.getElementById("root")!.hidden).toBe(true);
    expect(document.getElementById("mp-startup-safe")!.hidden).toBe(true);
  });
});
