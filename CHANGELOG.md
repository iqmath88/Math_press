# سجل تغييرات MathPress

## v0.9.0-alpha.5 — Unified Professional Publishing Studio (preview)
- Close the automated workspace and chapter publishing scope on verified baseline 4a8abfb (CI 47905228171 and 47905160466). Update the version for a new preview candidate; its own CI and physical iPad approval remain required.
- Test page-scoped writing guides against rendered header/footer boundaries instead of the retired studio-margins selector.
- Chapter publication metadata requires MathDoc 16; MathPage 2 remains unchanged. Earlier supported documents remain readable.
- No production merge or deployment; long-document performance optimization is the next independent phase.
- Constrain the iPad editing workspace, isolate sidebar scrolling, and stop writing guides at page boundaries.
- Use a shared design workspace shell, resource and inspector rails, and context-sensitive layer and geometry sections.
- Share the collapsible layer inspector across design studios and remove the duplicate cover layer list.
- Add chapter-specific print headers, footers, theme and numbering, including inherited chapter settings and matching index labels.
- Add lesson entries and typography options to the printed index, and lesson and chapter-number fields to academic print furniture.
- Restore the last document zoom or fit mode on reopen.
- Dock contextual box, media and column controls and share design view controls across covers and fixed pages.
- Add shared on-canvas group resize and rotation grips, and separate group lock and visibility controls.
- Add precise group resize and rotation, and duplicate or remove groups of fixed-page frames and custom cover layers.
- Save flat element groups in MathCover and fixed-page designs. Grouped MathDocs require format 15 and grouped standalone MathPage files use format 2.
- Share the layer picker and optionally export chapter contents with preview-only print density.
- Report actual preview page-break decisions, reuse design interaction history, and resolve dynamic chapter fields.

- Move whole chapters in one transaction, share the design entry, and validate ladder pagination against one reconstructed source.

## v0.9.0-alpha.4 — Educational Pagination Recovery

- Correct the angle-based ladder template, keep fitting solution steps together, and tag PDF builds and export settings.

## v0.9.0-alpha.3 — Hybrid Page Designer

- Named fixed page roles, explicit page management, reusable layer controls and cover-aware numbering in MathDoc 13.

## v0.9.0-alpha.2 — Unified Hybrid Publishing Engine

- MathDoc 12 adds ordered, editable A4 fixed pages alongside existing flow content. The shared PDF pipeline publishes the mixed sequence with its front cover.

## v0.9.0-alpha.1 — Hybrid Educational Publishing Studio

- Experimental A4 design surface with editable text and equation frames and portable .mathpage files.

## v0.8.0-rc.7 — Visual Design Studio (development)
- تحديد صفحة الصور المفقودة والكتل المتجاوزة وإتاحة الانتقال إليها من فحص الطباعة.

- أغلفة قابلة لإعادة التحرير في MathDoc 11، مع ملفات غلاف مستقلة ودمج الغلاف والمتن في تصدير PDF واحد.

- تحجيم أدنى ارتفاع للصندوق وترتيب الصناديق المتجاورة، وخصائص دقيقة للشارات والشريط الجانبي. تُحفظ الخصائص الجديدة في MathDoc 10.
- تنبيهات معاينة للصفحات الفارغة ودقة الصور واختلاف مقاس الغلاف.

- مقابض سياقية لعرض الصندوق التعليمي وحشوته مع التراجع والإعادة. يحفظ MathDoc 9 العرض المخصص ويظل فتح الإصدارات القديمة مدعوماً.

- توحيد حد قبول MathDoc واختبار رفض الإصدار التالي مع إبقاء المستند الحالي.
- مداخل للتأليف والتصميم والنشر في الشريط الحالي، وسجل مشترك لأوامر الحفظ والتصدير وتصميم الصفحة.
- Preserve frame geometry across zoom and add continuous, bounded resizing for two- and three-column layouts. Custom ratios are stored in MathDoc 8.

- Add a draggable divider for two-column layouts using the existing ratios and MathDoc model.
- Add four draggable page margins in the visual designer. Commit to the existing page settings and pagination model.

## v0.8.0-rc.6 — Illustrated Example Studio 1.0 (development)

- Consolidate page design commands into one workspace and add full-page fitting with separate detailed controls.
- Add Visual Page Frame Designer with pointer movement, resize handles, snap guides and portable relative placement shared with PDF.
- Stabilize the academic-frame save/reload regression and verify MathDoc reimport. Add page fields, logos, QR, color history and four SIL OFL fonts.
- Add Academic Page Frame Studio with twelve geometric bands, eight editable palettes, independent head/foot controls and a borderless reference capsule.
- Add independent header and footer galleries with 24 designs each and keep the eight legacy paired presets.
- Add numeric, Arabic-Indic, alphabetic, Roman, page/total and custom-prefix numbering, with optional first-page suppression.
- Configure a separate font, point size, weight and color for each existing header/footer text zone and the page number. Reuse the same styles in print.
- Bundle IBM Plex Sans Arabic and Source Serif 4 in regular and bold under the SIL Open Font License 1.1, with notices included in the build.
- Draw list markers in the independent PDF export using the list item’s direction and numbering, including nested lists and continued fragments.
- Keep editable diagrams, geometry, and images in the selected educational section.
- Add four illustrated worked-example structures and editable ladder and quadratic minimum examples.
- Reuse Layout Studio for side-by-side and stacked arrangements and move media between columns without deleting its source data.
- Save vector drawing strokes and captions. MathDoc 7 marks illustrated structures so an older installation rejects them safely.

## v0.8.0-rc.5 — Graph & Publishing Studio (2026-11-30)

- Merge Graph Studio 1.0–1.3: algebra input, touch geometry, standard conics and approximate numerical calculus.
- Merge Box Studio 2.0–2.1: opt-in premium frames, palettes, wide gallery, heading badges and editable worked examples.
- Add proportional two- and three-column layouts, configurable gaps and non-destructive unwrapping.
- Resolve shared stylesheet conflict while retaining both branches. Existing documents retain legacy appearance unless explicitly changed.
- Candidate only: combined mandatory CI, physical iPad/Windows, PDF visual parity, long-column pagination and numerical accuracy acceptance remain to be verified.

## v0.8.0-rc.4 — Stability & Quality Assurance (2026-11-30)

- Run advanced recovery, page design, creative studio, Word import and repeated smart-math checks on main; require build and all smart-math jobs before GitHub Pages deployment.
- Add Chromium/WebKit cover studio end-to-end checks for free design, photo editing, undo/redo, 300/600 DPI PDF and persistence. Give DPI control an explicit accessible label.
- Separate startup readiness from the five-second math interaction timeout without retries or reduced round counts.
- Extend the PDF benchmark to 150/216/300/450/600 DPI, page size and aggregate raster area checks, Linux browser process-tree RSS and JSON reports. Large-document benchmark results remain pending; aggregate image area is not proof of seam-free coverage.
- Verified application checkpoint `25d98d25bd996426fc7c3d1f8734bd18c6252d17`: all four repeated editing jobs, build and Pages deployment passed ([CI](https://github.com/iqmath88/Math_press/actions/runs/46367203072)).
- Keep release-candidate status pending physical iPad/Windows, printed output, backup resilience and performance acceptance. Version metadata is synchronized to 0.8.0-rc.4; verify its separate deployment before claiming that label is live.

## Cover Studio 5.1 — Professional Creative Edition (RC.3 preview)

- Add 12 cover templates, editable independent layers, custom photo/text/shape elements, blank canvas and original-resolution image storage.
- Add projected mathematical 3D surfaces, analytic double-cone intersection, camera and lighting controls, editorial layouts, selection grips and center snapping.
- Add local cover presets and active draft recovery, bounded undo/redo, photo color adjustments, masks, borders, shadows, fade and non-destructive edge-connected background cleanup.
- Add independent strip-rendered PDF export at 150/300/450/600 DPI and PNG export at 150/300 DPI. High-resolution PDF memory and visual parity remain subject to device validation.
- Attach a 300 DPI A4 cover snapshot to MathDoc 6 and optionally prepend it to independent PDF output without changing content-page numbering; also support prepending to external PDF.
- Verified code checkpoint `1ca50f90e8491741f308ac3af308a592481be537`: Vercel deployment and both GitHub Actions runs succeeded. [CI](https://github.com/iqmath88/Math_press/actions/runs/46314702121).
- Remaining: editable cover design embedded in MathDoc, advanced grouping/assets, complex-background segmentation, vector PDF, real-iPad and physical print validation, performance gates. Production remains unchanged.

## v0.8.0-rc.3 — Data Safety, Recovery & Performance Edition

- Restore the active document before mounting the editor and avoid saving blank startup documents.
- Add bounded autosave, manual save shortcuts and atomic revision checks.
- Recover unaccepted MathLive edits from a separate checkpoint while preserving the committed copy.
- Preserve Word section page breaks, numbering restarts and distinct nested lists with explicit fallback warnings.
- Report isolated PDF staging and capture timings for performance investigation.

## v0.8.0-rc.2 — High Performance & Production Readiness

- Publish delimiter input and its math conversion in one editor view update while retaining separate undo steps.
- Scope PDF raster capture to a reusable, isolated page host and reuse its stylesheet.
- Preserve Word list starts, numbering overrides and continuation across explicit page breaks.

## v0.8.0-rc.1 — Professional Production Edition

- Preserve explicit page breaks inside imported Word lists and retain list direction.
- Report unresolved Word images separately from imported images; preserve soft and nonbreaking hyphens and flag private-use glyphs.
- Add editable workbook fixtures and Arabic release and recovery instructions.


## v0.8.0-alpha.15 — Royal Glass Professional Publishing Studio

- Add physical page frame presets, safe-area guidance, and reusable local publishing identities.
- Preview edge-connected background cleanup and keep the source logo alongside the processed PNG.
- Add a searchable Arabic/English Quick Commands dialog and respect the system high-contrast preference.
- Reduce paint work in the light workspace while preserving the Royal header, gold accents and document styling.
- Update browser regression scenarios for the reorganized math and design tabs and theme controls.


## Royal Glass Publishing Studio — development increment

- Add explicit watermark opacity, size and rotation values, upright image defaults, centering and reset controls.
- Add touch size and top/center/bottom positioning handles in the page-design preview; correct preview paper proportions.
- Refine royal blue and gold workspace surfaces without changing document paper styles.
- Pending: real-device and PDF parity checks, arbitrary watermark positioning, transparent-background processing and reusable page identity library.


## v0.8.0-alpha.14.1 — Editing & Interaction Refinement

- Normalize Arabic-Indic and extended Arabic-Indic digits in new authoring input and offer an undoable conversion of existing editor content.
- Add direct edge, corner and rotation grips to the existing media interaction, with display dimensions in MathDoc, unit controls and isolated resize history.

## v0.8.0-alpha.14

- Keep editable content in ProseMirror while scheduling MathDoc persistence from the latest editor snapshot.
- Scope raster cloning to the active export sheet and report clone-and-font time separately.
- Refine academic identity headings and the solved-example question template.

## v0.7.0-rc.1 — Professional Publishing Studio

- Reuse portable templates and identities across installations.
- Preserve the selected image when inserting a geometric shape beside it.
- Guard the MathLive-to-text focus handoff and expand the visual acceptance samples.

- Store image bytes in IndexedDB while retaining access to older Blob records.
- Use compact raster previews during editing where available and restore originals for print and MathDoc backups.
- Add individual crop edges and persist reusable document palettes and fonts.
- Add SVG measurement lines and editable names to selected basic shapes.

## v0.7.0-preview.4 — Professional Publishing Studio

- Add eight publication frames, per-section typography, editable example numbers and reorderable solved-example sections.
- Add a derivatives chapter cover and worked solution. Add editable practice and focused review templates.
- Preserve new publication attributes in MathDoc 5 and omit neutral attributes from exports of older boxes.
- Exercise the visible file chooser on WebKit using a temporary on-disk image.

## v0.7.0-preview.3 — Glass Creative Studio

- Coalesce editor pagination observation on the next frame and preserve measurement caches through selection-only transactions.
- Hold the file chooser selection until image storage completes.
- Add a light and dark workspace palette and a persistent low-effects setting.
- Insert an editable solved-example box with dedicated solution and result sections.

## v0.7.0-preview.2 — Creative Studio

- Keep inserted raster originals in IndexedDB and embed them in portable MathDoc backups.
- Add editable SVG shapes and image controls for physical width, rotation, opacity, caption, and symmetric clipping.
- Add A3 and A5 to the existing page and print settings.
- Use MathDoc 5 for new media attributes, editable SVG shapes, and non-A4 paper. MathDoc 3 and 4 remain readable.

## v0.7.0-preview.1 — Creative Studio

- Add editable educational blocks, scoped formatting controls and document design presets.
- Add five editable templates, reusable local templates and a five-page derivatives sample.
- Protect Creative Studio properties in MathDoc 4 and keep the existing print engine.

## v0.6.1-rc.2

- Edit existing equations visually in place with MathLive, with explicit acceptance and cancellation.
- Commit an accepted equation as one history operation and preserve draft isolation in print and saved documents.
- Keep the optional advanced LaTeX source editor.

## v0.6.1-rc.1

- Skip delimiter searches for complete currency input and reuse unchanged block serialization and word counts.
- Extend the browser tests to headings, lists, tables, educational content and malformed input.

## v0.6.1-beta.1

- Convert completed LaTeX delimiters during typing and paste using the existing MathLive nodes.
- Keep the written source as a separate undo step and preserve the editor focus after conversion.
- Recover from late MathLive focus after returning to text.
- Add an editor preference and delimiter hint. Real iPad verification is pending.

## v0.6.0 — MathPress Studio

- Consolidate Studio, direct MathLive authoring, aligned solutions, structured exams, the refreshed workspace and A4 print improvements.
- Preserve educational metadata in MathDoc 4 and refuse imports that would discard protected values.
- Validate IndexedDB upgrades, offline use, browser compatibility and PDF output before deployment.
- Older builds may refuse protected MathDoc 4 files. Retain old MathDoc 3 originals and see RC-ACCEPTANCE.md for recovery and rollback.

## v0.6.0-rc.1

- Reject protected MathDoc imports that would lose unsupported content or properties.
- Cancel MathLive listeners and pending focus callbacks when equation views are removed.
- Improve dismissible panels and touch controls for release validation.

## v0.6.0-beta.1

- Introduce the Studio workspace, separate light and dark chrome, document properties, and editing-to-print navigation.
- Insert configurable examination outlines as one undoable edit and navigate questions and branches from the keyboard.
- Write MathDoc 4 for structured content that older builds would silently flatten. Existing compatible documents retain MathDoc 3.

## v0.6.0-alpha.2

- Add structured solution steps, relation columns, and editable MathLive fields for each side. Tab moves between relation fields; Escape returns to Arabic explanation text.
- Add examination lists with Arabic branches, numeric subbranches, multiple-choice lists, and marks.
- Extend the educational template menu with theorem, warning, homework, and reusable custom headings with independent color and optional numbering.
- MathDoc remains schema 3. Educational metadata uses optional paragraph and list attributes. Readers from earlier releases may discard these attributes when saving.
- Physical iPad and Windows verification is pending.

## v0.6.0-alpha.1

- أضيف الإدراج المباشر للمعادلات والبنى الرياضية مع الانتقال إلى الخانة الأولى، ولوحة للبحث والرموز الأخيرة والمفضّلة. يحتفظ التطبيق بمحرر مصدر LaTeX.
- أضيف أمر مستند فارغ مع إبقاء قوالب الإدراج التعليمية.
- يُلغى طلب التركيز المؤجل بمجرد دخول المعادلة، حتى لا يستعيد MathLive التركيز بعد العودة إلى النص أو أثناء التراجع والإعادة.

## v0.5.1

- ينتقل التركيز بين الفقرة والمعادلة بحسب اتجاه النص. يعيد `Escape` وزر «العودة إلى النص» المؤشر بعد المعادلة. يظهر زر المصدر خارج سطح النقر والتحرير، وتُوسَّع مساحة اللمس من دون تغيير حجم المعادلة المطبوعة.
- تنقل المعاينة الفقرة القابلة للاحتواء كاملة عند تفعيل «إبقاء الأسطر معًا». وعند تقسيم فقرة طويلة، تحمي أول وآخر سطرين عندما تتسع لهما الورقة.
- توسعت اختبارات Chromium وWebKit لتغطية المؤشر ومعاينة الطباعة في أبعاد iPad، كما يغطي مسار الترقية مستندات IndexedDB والعمل دون اتصال من v0.5.0.
- يبقى اختبار Safari على iPad فعلي مطلوبًا، خصوصًا لوحة الرياضيات باللمس ونافذة حفظ PDF الأصلية. قد تستدعي الأسطر أو الكتل الأطول من الورقة تقسيمًا استثنائيًا أو تنبيه المعاينة.

## v0.5.0

- أنماط تعليمية محفوظة مع المستند، وإدارة مجموعات الأنماط، وقوالب إدراج وترقيم.
- بحث واستبدال قابل للتراجع، وتنسيق مباشر للفقرات، وتكبير وتنقل.
- معاينة للطباعة، وخيارات الخلفيات والترقيم، وقوالب رياضية وتحرير للمعادلات.
- حدود لاستيراد الملفات وفك ضغط Word، والتحقق من بنية ملفات .mathdoc. فتح الملف ينشئ نسخة تحرير مستقلة. تحفظ ترقية المستندات المحلية القديمة نسخة أصلية قابلة للتصدير.
- عند تثبيت Service Worker يُعاد جلب الملفات ذات الأسماء الثابتة حتى يطابق HTML ملفات JavaScript وCSS في الكاش الجديد.
- تقسّم المعاينة الفقرات والجداول وقوائم خطوات الحل وتكرر رؤوس الجداول.
- تتجنّب المعاينة الصفحات الفارغة الناتجة عن الفواصل اليدوية الزائدة، وتحافظ على ترتيب الصفوف المدمجة عند تقسيم الجدول، وعلى ترقيم خطوات الحل المتتابعة ومعادلاتها السطرية.
- صُححت مواضع اللمس على iPad، وعُزلت معرّفات الرسوم في نسخة الطباعة، واستُبعدت فواصل المؤشر الداخلية من فحص صور الطباعة.
- يختبر مسار النشر البناء والتحرير والطباعة وChromium وWebKit وترقية IndexedDB قبل نشر GitHub Pages. تحقّق اختبار الترقية من استرجاع النص والمعادلات وتحميل ملفات JavaScript وCSS دون اتصال.

### القيود المعروفة

- تعرض شاشة التحرير فواصل تقديرية على مستوى الكتل. يُحسب التقسيم التفصيلي للفقرات والجداول في معاينة الطباعة.
- تعرض المعاينة تحذيرًا للكتل التي تتجاوز ارتفاع صفحة A4 ويتعذّر تقسيمها، مثل مجموعة صفوف مدمجة كبيرة. راجع ملف PDF الناتج عند ظهور التحذير.
- تعتمد خيارات حفظ PDF ونطاق الصفحات والخلفية على نافذة الطباعة في نظام التشغيل. تغطي الاختبارات الآلية محاكاة iPad، وأُقرّ اختبار Safari اليدوي على الجهاز قبل الدمج.

## 0.8.0-alpha.5 — preview checkpoint

- Added print diagnostics and kept in-bounds sheet footers inside fixed print
  page boxes. The print action waits for the images in the preview itself.
- Clarified unset media properties and enabled resolution checks for auto-sized images.
- Added a short A4 regression with Arabic text, MathLive equations and an uploaded
  bitmap. Native Apple print reproduction and the full performance gate remain open.

- Added contextual image and shape controls with an on-page width handle. Drag
  release creates one reversible edit without changing the original media.

## 0.8.0-alpha.6 — PDF feasibility checkpoint

- Added build identification to the application version dialog.
- Added an isolated PDF feasibility harness and CI samples. Arabic text
  extraction is still an open acceptance gate for independent export.

## 0.8.0-alpha.7 — Print Edition proof and compact toolbar

- Added an isolated vector PDF probe with HarfBuzz shaping and Unicode BiDi.
- Moved the design tools entry into the quick ribbon and compacted the
  tablet landscape header.
- Added lighter editor-only styling for educational boxes.

## 0.8.0-alpha.8 — experimental PDF download

- Added an on-demand raster export dialog in print preview. It creates a PDF
  Blob from paginated MathDoc, with range, resolution, download and sharing.
- Loaded static MathLive styles with the app for offline preview rendering.

## 0.8.0-alpha.9 — print resolution checkpoint

- Defaulted independent PDF to 300 DPI and exposed five physical resolutions.
- Added cropped and rotated image rendering and explicit memory safeguards.
- Brought range, ink mode, page furniture and watermark settings into export.

## 0.8.0-alpha.10 — معاينة التصدير المجزأ

- أضيف رسم مجزأ للدقات العالية مع تداخل عند الحواف وقص داخل PDF.
- يعاد استخدام Canvas صغير مع تقدم وإلغاء على مستوى الأجزاء.

## 0.8.0-alpha.11 — كتالوج الصناديق الأكاديمية

- أضيفت علامات مميزة للأنواع التعليمية الـ23 وثلاث عينات PDF من مسار التصدير المستقل.
- ثُبّت اتجاه الأعداد في الرسم وأُزيحت أسماء رؤوس الأشكال عن النقاط.
- قُلّل عمل تجهيز المعادلات والأنماط المكرر أثناء التصدير وأُضيف قياس مراحله.

## 0.8.0-alpha.12 — قياس استقرار المحرر

- دمج زيارات DOM الخاصة بقياس الصفحات ومراقبة أحجامها.
- أضيف فحص لهوية MathLive والتراجع في مستند من 100 صفحة.
- قُسّمت قراءة بكسلات التدرج الرمادي إلى شرائح لتقليل الذاكرة المؤقتة.

## 0.8.0-alpha.13 — معاينة قياس التحويل والتحرير

- أزيل مرور تجريبي مكرر لإضافات التحرير عند تحويل النص مع إبقاء مسار النهايات غير النصية.
- أضيف قياس مستقل لفتح المعادلة وتحريرها واعتمادها والتراجع والإعادة.
- أزيل نسخ مكرر بحجم PDF عند إنشاء Blob حين يسمح المخزن بذلك.
