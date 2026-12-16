import { startup } from "./startup";

window.mathpressStartup?.metadata(import.meta.env.VITE_APP_VERSION, import.meta.env.VITE_APP_BUILD);
if (window.mathpressStartup?.recovery) {
  const button = document.getElementById("mp-startup-center") as HTMLButtonElement | null;
  const host = document.getElementById("mp-recovery-center");
  if (button && host) {
    button.hidden = false;
    button.onclick = async () => {
      button.disabled = true;
      host.hidden = false;
      host.textContent = "جارٍ تحميل أدوات الاسترداد…";
      try {
        const { mountRecoveryCenter } = await import("./recoveryCenter");
        mountRecoveryCenter(host);
        button.hidden = true;
      } catch {
        host.textContent = "تعذّر تحميل مركز الاسترداد. لم تُفتح قاعدة المستندات. حاول مجددًا.";
        button.disabled = false;
      }
    };
  }
} else {
  startup.stage("module-loading");
  void import("./main").catch(() => startup.fail("module-load"));
}
