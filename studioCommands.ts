import { Download, FilePlus2, Printer, RectangleVertical, Save, Sigma, ImagePlus, LineChart, Table, SeparatorHorizontal, Undo2, Redo2 } from "lucide-react";
import type { PageDesignSection } from "./PageSettingsDialog";

type CommandContext = {
  onNewBlank?: () => void;
  onSave: () => void;
  onSaveCopy?: () => void;
  onExport: () => void;
  onPrint: () => void;
  onPageSettings: (section?: PageDesignSection) => void;
};

export function studioCommands(actions: CommandContext) {
  return {
    "file.newBlank": { label: "مستند فارغ", icon: FilePlus2, available: Boolean(actions.onNewBlank), run: () => actions.onNewBlank?.() },
    "file.save": { label: "حفظ المستند", icon: Save, available: true, run: actions.onSave },
    "file.saveCopy": { label: "حفظ نسخة مستقلة", icon: FilePlus2, available: Boolean(actions.onSaveCopy), run: () => actions.onSaveCopy?.() },
    "file.export": { label: "تصدير المستند كملف قابل للتحرير", icon: Download, available: true, run: actions.onExport },
    "publish.pdf": { label: "طباعة / PDF", icon: Printer, available: true, run: actions.onPrint },
    "design.page": { label: "تصميم الصفحة", icon: RectangleVertical, available: true, run: (section: PageDesignSection = "academic") => actions.onPageSettings(section) }
  };
}

type EditorCommandContext = {
  inlineMath: () => void;
  blockMath: () => void;
  table: () => void;
  image: () => void;
  graph: () => void;
  pageBreak: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

export function studioEditorCommands(context: EditorCommandContext) {
  return {
    "insert.mathInline": { label: "معادلة سطرية", keywords: "equation inline math", icon: Sigma, available: true, run: context.inlineMath },
    "insert.mathBlock": { label: "معادلة مستقلة", keywords: "equation display math", icon: Sigma, available: true, run: context.blockMath },
    "insert.table": { label: "إدراج جدول", keywords: "table grid", icon: Table, available: true, run: context.table },
    "insert.image": { label: "إدراج صورة", keywords: "image photo", icon: ImagePlus, available: true, run: context.image },
    "insert.graph": { label: "إدراج رسم بياني", keywords: "graph plot", icon: LineChart, available: true, run: context.graph },
    "insert.pageBreak": { label: "إدراج فاصل صفحة", keywords: "page break", icon: SeparatorHorizontal, available: true, run: context.pageBreak },
    "edit.undo": { label: "تراجع", keywords: "undo", icon: Undo2, available: context.canUndo, run: context.undo },
    "edit.redo": { label: "إعادة", keywords: "redo", icon: Redo2, available: context.canRedo, run: context.redo }
  };
}
