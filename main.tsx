import React from "react";
import { startup } from "./startup";
import { createRoot } from "react-dom/client";
import { MathfieldElement } from "mathlive";
import "mathlive/fonts.css";
import "mathlive/static.css";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import "@fontsource/amiri/latin-400.css";
import "@fontsource/amiri/latin-700.css";
import "@fontsource/noto-naskh-arabic/arabic-400.css";
import "@fontsource/noto-naskh-arabic/arabic-700.css";
import "@fontsource/noto-naskh-arabic/latin-400.css";
import "@fontsource/noto-naskh-arabic/latin-700.css";
import "@fontsource/cairo/arabic-400.css";
import "@fontsource/cairo/arabic-700.css";
import "@fontsource/cairo/latin-400.css";
import "@fontsource/cairo/latin-700.css";
import "./styles.css";
import App from "./App";
import { loadJXG } from "./graph";
MathfieldElement.fontsDirectory = null;
MathfieldElement.soundsDirectory = null;
class StartupErrorBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { startup.fail("render-error"); }
  render() { return this.state.failed ? null : this.props.children; }
}
startup.stage("react-render");
createRoot(document.getElementById("root")!).render(
  <React.StrictMode><StartupErrorBoundary><App /></StartupErrorBoundary></React.StrictMode>
);
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  const register = () => {
    const worker = new URL(import.meta.env.BASE_URL + "sw.js", document.baseURI);
    navigator.serviceWorker.register(worker, {updateViaCache:"none"}).then(reg => {
      const notify = () => {
        if (!reg.waiting || !navigator.serviceWorker.controller || document.getElementById("mp-update-notice")) return;
        const notice = document.createElement("aside");
        notice.id = "mp-update-notice";
        notice.className = "no-print";
        notice.dir = "rtl";
        notice.setAttribute("role", "status");
        Object.assign(notice.style, {position:"fixed",bottom:"16px",insetInlineStart:"16px",zIndex:"1000",maxWidth:"min(360px, 90vw)",padding:"12px",background:"#17365d",color:"#fff",borderRadius:"8px",boxShadow:"0 4px 16px #0003"});
        notice.textContent = "يتوفر تحديث جديد. احفظ عملك وتأكد من اكتمال الحفظ، ثم أغلق جميع نوافذ التطبيق وافتحه مجدداً.";
        const dismiss = document.createElement("button");
        dismiss.type = "button";
        dismiss.textContent = "لاحقاً";
        dismiss.style.marginInlineStart = "8px";
        dismiss.onclick = () => notice.remove();
        notice.append(dismiss);
        document.body.append(notice);
      };
      reg.addEventListener("updatefound", () => {
        const installing = reg.installing;
        installing?.addEventListener("statechange", notify);
      });
      notify();
      const check = () => { if (document.visibilityState === "visible") void reg.update().catch(console.warn); };
      document.addEventListener("visibilitychange", check);
      void reg.update().catch(console.warn);
    }).catch(console.error);
    setTimeout(() => { void loadJXG().catch(() => undefined); }, 4000);
  };
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}
