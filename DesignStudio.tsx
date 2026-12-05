import { lazy, Suspense, type ComponentProps, type ReactNode } from "react";

const Cover = lazy(() => import("./CoverStudio"));
const FreePage = lazy(() => import("./FreeLayoutStudio"));

type Props =
  | { mode: "cover"; studio: ComponentProps<typeof Cover> }
  | { mode: "page"; studio: ComponentProps<typeof FreePage>; metadata: ReactNode };

export default function DesignStudio(props: Props) {
  if (props.mode === "cover") return (
    <Suspense fallback={<div className="modal-backdrop no-print"><div className="modal" role="status">جارٍ تحميل استوديو التصميم…</div></div>}>
      <Cover {...props.studio}/>
    </Suspense>
  );
  return <div className="modal-backdrop no-print">
    <section className="modal fixed-page-studio" role="dialog" aria-modal="true" aria-label="مصمم صفحة المستند">
      {props.metadata}
      <Suspense fallback={<p>جارٍ تحميل استوديو التصميم…</p>}><FreePage {...props.studio}/></Suspense>
    </section>
  </div>;
}
