# MathPress — قرارات البنية

## مبادئ ثابتة
1. مصدر المعادلة (LaTeX) يبقى هو الحقيقة الأساسية وقابلًا للتحرير، ولا يُحوَّل إلى صورة.
2. نموذج المستند (JSON من TipTap داخل غلاف MathPress v3) مستقل عن الواجهة وعن محرك الطباعة.
3. لا تُرفع المستندات إلى خادم.
4. فشل الحفظ يجب أن يكون ظاهرًا، مع تشجيع المستخدم على التصدير الاحتياطي.
5. أي تغيير غير متوافق على صيغة `.mathdoc` يرفع `schemaVersion` مع دالة ترقية في `document.ts` واختبار لها.

## نموذج المستند (v3)
`{ format, schemaVersion: 3, id, title, page{orientation, marginsMm}, headerText, footerText, showPageNumbers, content: TipTap JSON, updatedAt }`
عقد مخصصة: `mathInline` و`mathBlock` (الخاصية `latex`)، `pageBreak`، وصورة بخاصية `width`، وخاصية `dir` على الفقرات.
عقد إضافية: `graph` (الخاصية `spec`)، و`columns`/`column`. مستندات v1 وv2 تُرقّى عند القراءة.

## تقسيم الصفحات
- الورقة مستند متصل واحد؛ كل كتلة من المستوى الأعلى بلا هوامش خارجية (التباعد بـ padding) ليكون القياس دقيقًا.
- `Pagination.ts` يقيس ارتفاع الكتل (`getBoundingClientRect`) ويستدعي `computeBreaks` (منطق صرف في `paginate.ts`) ثم يحقن عناصر زخرفة (Decoration widgets) تمثل: فراغ نهاية الصفحة + التذييل + فجوة بصرية + هامش الصفحة التالية.
- في الطباعة تُخفى الفجوة ويُفرض فاصل صفحة بعد كل تذييل، ويُعاد التكبير إلى 100%. تُحسب قرارات إبقاء الفقرة مع التالية وبدء صفحة قبلها عند قياس الكتل.
- قيد معروف: لا تقسيم داخل الفقرة أو الجدول.

## معادلات
MathLive داخل NodeView يدوي (بلا React). الخطوط تُضمَّن عبر `mathlive/fonts.css` مع `fontsDirectory = null`.

## PWA
الصفحة الرئيسية: الشبكة أولًا؛ الملفات المجزأة والخطوط: المخزن أولًا. يتغير اسم المخزن مع بصمة البناء، وتُحذف مخازن البنى الأقدم لنطاق التطبيق عند التفعيل.

## إضافات فرع 0.5

- تحمل الفقرات مراجع الأنماط وخصائص التنسيق المباشر في TipTap. يحفظ المستند تعريفات الأنماط المعدلة وبداية الترقيم كحقول اختيارية في صيغة 3. تُطبّق قواعد النمط خارج علامات النص اليدوية.
- نتائج البحث زخارف مؤقتة. استبدال النص معاملة قابلة للتراجع. تعديل LaTeX يتم في محرر المعادلة.
- تُكتب لقطات الحفظ في IndexedDB بترتيبها بما فيها اللقطة المعلقة عند الانتقال. فتح ملف MathPress ينشئ نسخة مستقلة بعد التحقق من بنية المستند. عند تحديث سجل v1 أو v2 في المكتبة يُكتب السجل الأصلي والنسخة المرقّاة في معاملة واحدة.
- يتحقق مستورد Word من أحجام الأجزاء أثناء فك الضغط ويحافظ على تحويل Office Math. معرّف تخزين PWA مشتق من بصمة ناتج Vite، مستقل عن IndexedDB.

## العمل المتبقي

يتطلب الإصدار المستقر تقسيم الفقرات والقوائم والجداول الطويلة داخل الكتلة، واستمرار الترقيم وتكرار رؤوس الجداول، والتحقق من أثر ذلك على المؤشر والتراجع. يحتاج الاسترداد بعد توقف التطبيق ومراجعة TipTap واختبار الأجهزة الفعلية إلى تحقق إضافي.

## Editor and publishing boundary

React document settings and the last complete persistence snapshot have
different lifecycles. ProseMirror manages editable content, selection and
history. A committed document update synchronously refreshes the saved
snapshot and schedules IndexedDB persistence. Rendering the application shell
does not require routing the content through App state. Settings changes
compose with the latest content. Explicit export, new-document and print
actions finish an active visible equation draft before taking the snapshot or
replacing the editor. Cancellation still restores the previously accepted
value. Thumbnail-label work subscribes only while the page list is visible.

Print Edition remains lazy and receives the prepared print paper. Per-page
temporary DOM is separate from the editable document. The raster clone
receives the active sheet and normalized style rules. Each canvas and its
image object URLs are released after the page, including on cancellation.

### Release candidate import boundary

DOCX import creates a new document after parsing. It preserves explicit list
page breaks as document blocks rather than hiding them in list markup.
The import report identifies unsupported images and embedded equations.
A generated classroom fixture checks the Word-to-editor-to-backup-to-print
path. Main and production remain gated on RC acceptance.

## RC.3 document persistence
The editor mounts after IndexedDB bootstrap. Revision checks and active-document metadata share the document transaction. Recovery records use reserved keys in the existing store so the IndexedDB and MathDoc schema versions remain unchanged. See DATA-PERSISTENCE-AND-RECOVERY.md.

## Experimental fixed-page surface

The development entry at `?studio=free-layout` mounts independently from TipTap. Version 1 of the `.mathpage` format stores stable frame IDs, editable Arabic text or LaTeX, and integer millimeter geometry within an A4 safe area. Pointer gestures preview locally and commit once. The editor and browser printing use the same page and frame tree. The route is limited to the 0.9 alpha branch and does not change MathDoc 11 or load or write the document database. Cross-document placement, anchoring, wrapping, layers and grouping still require verified integration.

## Hybrid document boundary (alpha.2)

A `fixedPage` atom in the root TipTap content sequence is the authoritative order boundary. Existing flow blocks stay in TipTap; the atom stores a stable section ID and a validated MathPage payload. MathDoc 12 is required for the atom, and ordinary MathDoc 11 documents retain their existing format. The editor opens the same Free Layout surface in a temporary draft and commits an insertion or update in one transaction.

The existing print paginator starts and ends a dedicated sheet at each fixed-page atom. The print edition consumes the same sheets and embeds any existing front cover in the same PDF. Fixed pages are restricted to A4 portrait. They count in the document sequence but use no flowing furniture or separate watermark. Other sizes, additional covers, explicit numbering policies, asset frames, shared layering and anchors remain future integration work.
