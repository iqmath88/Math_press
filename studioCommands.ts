import { Download, FilePlus2, Printer, RectangleVertical, Save } from "lucide-react";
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
