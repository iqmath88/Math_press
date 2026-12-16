// Startup telemetry intentionally contains no document data, URLs or exception messages.
export type StartupStage = "module-loading" | "react-render" | "library-read" | "active-restore" | "editor-init" | "ready";
export type StartupFailure = "module-load" | "render-error" | "storage-read" | "runtime-error" | "unhandled-rejection";
export interface StartupMonitor {
  stage(stage: StartupStage): void;
  fail(code: StartupFailure): void;
  metadata(version: string, build: string): void;
  readonly recovery: boolean;
}
declare global {
  interface Window { mathpressStartup?: StartupMonitor }
}
export const startup = {
  stage: (stage: StartupStage) => window.mathpressStartup?.stage(stage),
  fail: (code: StartupFailure) => window.mathpressStartup?.fail(code),
};
