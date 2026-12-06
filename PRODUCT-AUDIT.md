# تدقيق MathPress Studio قبل Professional 1.0

نطاق هذه الدفعة هو RC.7 في PR #21. الإصدار المرجعي للتدقيق هو f752930. مرجع RC.6 المنفصل هو c19700c في PR #20. مستندات البنية والتسليم والتوافق والطباعة والأداء والاسترداد والاختبار والدليل تصف مراحل مختلفة، ولذلك رُبطت النتائج هنا بمسارات الكود وبوابات CI الحالية.

## نتائج مثبتة

| الأولوية | الدليل | المعالجة ومعيار القبول |
| --- | --- | --- |
| P0 | سجل [RC.7](https://github.com/iqmath88/Math_press/actions/runs/47159670588) أظهر انتظار رسالة رفض الملف المستقبلي بعد استيراد fixture بالإصدار 8. يدعم document.ts الإصدار 8 بالفعل. | توحيد الحد الأعلى في mathDocVersion.ts، واستعمال الحد + 1 في studio.e2e.cjs. يجب أن تظهر رسالة الرفض وأن يبقى عنوان المستند المفتوح ومحتواه محفوظين. اختبار columnDivider.e2e.cjs يعيد فتح ملف 8 ويفحص نسب الأعمدة وPDF. |
| P0 | في WebKit، يشترك VisualFrameCanvas.tsx وبيانات الإطار في حد ارتفاع الشريط. بدأ القياس عند ارتفاع 19.135px وموضع 4.885px في شريط 28.924px. الزيادة المتاحة قرابة 4.90px. | تحقق من الهندسة المتوقعة بعد تطبيق الحد ومن القيمة المحفوظة. سجّل الطرح القديم بالفعل قبول التحجيم في تشغيل f752930. أبقِ فحص السحب البصري والقياس المحفوظ واختبار جهاز iPad شرطاً مستقلاً. |
| P1 | في Toolbar.tsx تصل أزرار عدة إلى التصدير وإعدادات الصفحة، وكان البحث السريع يعرّف مجموعة أخرى مستقلة من الأوامر. يعرض App.tsx أيضاً طرقاً لفتح خصائص المستند والغلاف. | اربط الاختصارات بمفاتيح أوامر واحدة تدريجياً. بدأت الدفعة بالحفظ وتصدير MathDoc وPDF وتصميم الصفحة. تحقق من فتح الحوار نفسه والسلوك نفسه عبر الاختصارات. |
| P1 | يحتفظ Editor.tsx بمثيل TipTap واحد ويعطّل إعادة تصييره التلقائية عند المعاملة. في المقابل يستمع Toolbar.tsx إلى معاملات تغيّر المستند أو التحديد أو العلامات، ويستخرج Editor.tsx لقطة المحتوى وعدد الكلمات عند كل تحديث للمحتوى. | قِس React commits وزمن snapshot والكتابة مع المستندات الكبيرة قبل إعادة الهيكلة. اعزل قياس التحرير عن PDF. افصل اشتراكات الأدوات إذا ثبت أثرها، مع الحفاظ على التحديد وحالات Undo وRedo والحفظ. |
| P1 | VisualFrameCanvas.tsx يستعمل Pointer Capture وعتبة بدء 3px، ويعالج فقد الالتقاط. PageSettingsDialog.tsx هو مدخل تطبيق إعدادات الصفحة. AcademicFrameStudio.tsx يبقى مسار خصائص الإطار. | افحص الإلغاء والتكبير وتغييرات الاتجاه واللمس ولوحة المفاتيح. تحقّق من ثبات نموذج المستند حتى تطبيق مسودة الإطار. |
| P1 | Pagination.ts ينتج زخارف صفحات للمحرر وPrintPagination.ts يجزّئ DOM للطباعة باستخدام Range. PrintPreview.tsx وPrintEditionDialog.tsx مساران لعرض الصفحات وإعداد الإخراج. | قارن حدود الصفحات والهوامش والتذييلات وترقيم RTL لعينات الجداول والأعمدة والكسور. اجعل الفروق المثبتة جزءاً من اختبارات الانحدار. |
| P1 | printEditionRaster.ts يجزّئ التحويل إلى tiles ويحرر حجم canvas. قياس الذاكرة الذروية على iPad عند 600 DPI يحتاج جهازاً فعلياً. | راقب الإلغاء والذروة وفتح الناتج في Files. افصل زمن الترقيم والتحويل والترميز. احفظ حدود الذاكرة بدل استنتاجها من إخلاء canvas. |
| P1 | storage.ts يحمي تعارض المراجعات والإصدارات المستقبلية، وdocument.ts يرفع الإصدار للأعمدة الحرة. imageAssets.ts يخزن الأصل والمعاينة ويحوّل المراجع عند النقل. | اختبر رفض ملف مستقبلي مع إبقاء الأصل، وفتح MathDoc القديم، والنقل إلى ملف مستقل ثم الاستعادة دون اتصال. افحص المرفقات الأصلية عند استعادة النسخ الاحتياطية. |
| P1 | يسمح importValidation.ts بمصادر صور HTTP/HTTPS وبعض Data URLs. يمر تخزين SVG عبر sanitizeVector في imageAssets.ts. | راجع حدود حجم الاستيراد والتحقق من SVG ومسارات الشبكة الخارجية بملفات ضارة اختبارية آمنة. تحقّق من ثبات الاستيراد عند حظر الشبكة. لم يُثبت هذا التدقيق استغلالاً أمنياً. |
| P2 | CoverStudio.tsx استوديو مستقل للغلاف، وBlockStyleLibrary.tsx يعرض مكتبة الأنماط. StudioMediaControls.tsx وGraphDialog.tsx وGraphNode.ts وMathNodes.ts تحتفظ بأدوات وتفاعلات متخصصة. | اعرض أدوات العنصر ضمن التصميم الحالي دون تحويل الغلاف أو الرسم أو المعادلة إلى محرر مستند ثانٍ. اختبر التحديد، وخروج MathLive، وتعديل الرسم والصورة وUndo/Redo. |
| P2 | styles.css يحتوي قواعد متراكبة للشريط واللوحات، مع قواعد للأجهزة الخشنة وSafe Area. أثر التراكم على الوضعين واللوحة الافتراضية يحتاج قياساً بصرياً. | قِس 110 CSS px في iPad الأفقي، واختبر Fit Page واللوحات في الوضع العمودي مع Visual Viewport ولوحة المفاتيح. أزل قواعد CSS بعد إثبات التكرار بصرياً. |

## مصفوفة التنفيذ والقبول

| المسار | الحالة في هذه الدفعة | دليل القبول |
| --- | --- | --- |
| استعادة RC.7 وملفات MathDoc | إصلاح مستقل، اختبارات Chromium المحلية ناجحة | تشغيل Chromium وWebKit على SHA النهائي وفتح مستند قديم ومستند 8 وفحص رفض الإصدار الأعلى |
| نقاط الدخول إلى التأليف والتصميم والنشر | مبدّل في الشريط يستعمل مثيل المحرر القائم | اختبار بقاء عقدة المحرر والتحديد عند تبديل المساحات، ثم فحص موضع التمرير واللمس على الجهاز |
| سجل الأوامر | يغطّي الأوامر الستة الأولية | توحيد أوامر الخطوط والألوان والمحاذاة والصناديق والرسوم والطبقات والقوالب ما زال مطلوباً |
| التصميم المباشر والتغطية البصرية | باقية على نطاق Visual Studio السابق | قياس الاستخدام على iPad، واختبارات الصناديق والتحجيم والطبقات وتقييم PDF الفعلي |
| قبول الإصدار | معلق على CI والدليل اليدوي | Chromium وWebKit وملفات العينة وتحقق iPad Pro فعلي ومحافظة على مساري PR #20 وPR #21 |

ينتهي المرفق عند عنوان اختبار سهولة الاستخدام. يستند نطاق التنفيذ هنا إلى المتطلبات المكتوبة قبله.

## متابعة بوابات Professional 1.0

| المسار | ما يمكن التحقق منه في هذه الدفعة | ما بقي للاعتماد |
| --- | --- | --- |
| الشريط المدمج | تشغيل 47284343342 سجّل 52 + 59 بكسل في WebKit مقابل 52 + 51 في Chromium. أزيل حجز مساحة شريط التمرير الأفقي في الشريط اللمسي الأفقي، مع إبقاء التمرير والحد الأصلي واختبار أهداف لمس 44 بكسل. | قياس WebKit بعد التصحيح، ثم iPad Pro فعلي مع لوحة المفاتيح واللمس. |
| مساحات العمل والأوامر | يتشارك الشريط وبحث الأوامر إجراءات إدراج المعادلة والجدول والصورة والرسم والفاصل والتراجع والإعادة. | بقية أوامر التنسيق والطبقات والقوالب، وقياس الانتقالات عند تنشيط معادلة في MathLive. |
| الصناديق والتحرير المباشر والتخطيط | تعتمد تغطية الإطار والأعمدة على اختبارات visualFrame وcolumnDivider الحالية. | مصفوفة مقابض الصناديق والعناصر، الالتفاف، التحديد المتعدد، التجميع والطبقات. |
| الأغلفة والهوية والمشاريع | رصد التدقيق أن مسار الإرفاق يحفظ PNG في المستند وأن استوديو الغلاف مستقل. | غلاف قابل لإعادة التحرير مع أصوله في ملف المشروع، وهوية موحّدة وحزم مشروعات قابلة للنقل. |
| الرياضيات وأدوات المدرس | تبقى اختبارات MathLive الحالية ضمن CI. | قبول مسارات المدرس وبنك المحتوى على عينات استخدام فعلية. |
| الطباعة وPreflight | يحافظ التغيير على إعدادات PDF وتجزئة الرسم الحالية. | فاحص الموارد والهندسة، قياسات زمن وذاكرة PDF وجودته، مضاهـاة PDF مع المعاينة وكتالوج الأغلفة. |
| التوافق وسهولة الاستخدام | قياس Chromium للشريط في وضعَي محاكاة الجهاز. | إمكانية الوصول على الجهاز، قياسات المستخدمين وSUS، بيانات الأداء، وتسلسل اعتماد RC.6 ثم RC.7. |

## Creative & Publishing Engine continuation

- CI 47291819580 passed on b36c791. RC.6 stays at c19700c.
- Phase A delivers the first width and padding controls, history, portable layout and saved styles. The visualBox E2E covers editing, preview and MathDoc. The control moves during the gesture, and the box reflows on release.
- Phase A still needs reordering, the remaining geometry controls, and the 23-box color/grayscale/economy catalogue. Phase B advanced media/layout, C editable covers, D preflight and PDF performance, E projects, F remaining commands, G chapters, and H–J usability, device and release acceptance remain open.

## Visual Box Completion and printing checkpoint

- Box geometry gains minimum height, two badge font sizes and side stripe width. The MathDoc 10 boundary prevents a 9-reader from silently dropping these fields. The selected-box interface still uses the existing title selection entry.
- Smart Print Preflight now reports blank bodies and estimated low image DPI per page, and flags cover/body size differences. These findings are advisory. The existing export blockers still apply. Navigation is to the affected print page. Complete overlap, numbering and offline-resource checks remain open.
- Cover Studio currently rasterizes attachments at 300 DPI and App stores them as coverImage. Editable cover data linked to a document, expanded paper sizes, cover catalogue and PDF performance benchmarks remain open. No cover migration was introduced in this checkpoint.

## Cover Studio and PDF attachment checkpoint

- The 12 existing cover templates span title bands, editorial layouts, chapter graphics and the grade register. The studio already supports an editable layer stack, photo effects, mathematical geometry and tiled 600-DPI cover export. Its previous attachment boundary reduced these resources to a 300-DPI A4 PNG. A portable editable attachment now preserves those resources in MathDoc 11 alongside the print image. Legacy PNG-only covers remain readable. Standalone .mathcover files share validation with attached designs.
- Attached designs reopen from the document rather than another document's active cover draft. Cross-context Chromium automation verifies the Arabic text, original image, stored export DPI and editing after portable import.
- The body exporter inserts the cover into its existing PDF instance. This removes the second PDF load/serialize cycle on covers while retaining tiling and the established A4 cover dimensions. The preview still identifies mismatched cover and body sizes.
- The nine existing catalogue pages were reviewed visually. In economy mode, some floating-title text crossed the frame border when the background became transparent. The floating title now paints a white knockout over the rule.
- Open: cover layout redesign and full template audit, larger template library, variable cover sizes, multiple covers, full Preflight, 50–200-page performance and measured peak-memory improvement, WebKit on the final SHA and physical iPad acceptance.

### Alpha.3 page and cover audit

The page panel distinguishes explicit editable pages from derived flow thumbnails. Explicit items can be edited, moved to another explicit slot, duplicated or deleted with TipTap history. Fixed front/back/chapter roles are excluded from the logical print count. Full chapter grouping and the legacy Cover Studio interface migration are still required.

### Alpha.5 checkpoint

- The section panel moves chapter cover plus subsequent flow and fixed pages together using explicit boundaries. It does not move derived print-page numbers.
- The common design entry preserves legacy editable cover data. A shared editing model, visual inspector parity, template catalogue and independent chapter settings remain open.
- The reference PDF split is confirmed visually. The reconstructed fixture does not match its page geometry exactly, and the same-fixture comparison did not reduce the page count.

### Professional workspace checkpoint (PR #22)

- Box and media controls previously mounted above the document on selection. The layout editor added a second row for column properties. Both now render in the same contextual rail beside the paper on wide screens. In portrait touch layouts the rail wraps above the paper and is height-limited and collapsible.
- Box settings are divided into style/identity, title/numbering, typography, appearance, layout (with precise measurements), print, and management. Existing commands and attributes are reused.
- MathCover and the fixed-page editor now share undo/redo, fit, zoom and focus controls. Their existing property sets and artwork rendering are preserved. A complete shared inspector, tab consolidation, and chapter publishing remain open.
- The available ladder PDF is the earlier two-page A4 attachment (2,421,870 bytes), not the reported one-page iPad export. This change does not modify pagination or the example.

Chromium iPad-sized touch emulation measured the landscape header and tabs at 103 CSS px (52 + 51), with 44 px tab targets. The rail opened without moving the top of the landscape page stage; portrait uses the collapsible stacked rail. The quick PDF action and file-tab PDF action still share the same command but are both visible when File is expanded. The design inspector still has native format-specific controls. The distinct iPad and WebKit gates still apply.
