import { startup } from "./startup";

window.mathpressStartup?.metadata(import.meta.env.VITE_APP_VERSION, import.meta.env.VITE_APP_BUILD);
if (!window.mathpressStartup?.recovery) {
  startup.stage("module-loading");
  void import("./main").catch(() => startup.fail("module-load"));
}
