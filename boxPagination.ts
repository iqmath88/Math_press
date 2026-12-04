import type { JSONContent } from "@tiptap/core";

export const boxPaginationModes = {
  together: "إبقاء الصندوق كاملاً إن أمكن",
  sections: "التقسيم بين الأقسام",
  steps: "إبقاء خطوات الحل كاملة",
  nextPage: "بدء الصندوق في صفحة جديدة"
} as const;
export const continuationModes = { repeat: "تكرار العنوان", none: "إخفاء عنوان المتابعة" } as const;
export const isBoxPaginationMode = (value: unknown) => typeof value === "string" && Object.hasOwn(boxPaginationModes, value);
export const isContinuationMode = (value: unknown) => typeof value === "string" && Object.hasOwn(continuationModes, value);

export function hasCustomBoxPagination(content: JSONContent) {
  const pending = [content];
  while (pending.length) {
    const node = pending.pop()!;
    if (node?.type === "educationBlock" && (node.attrs?.boxPagination != null || node.attrs?.boxContinuation != null))
      return true;
    if (Array.isArray(node?.content)) for (const child of node.content) pending.push(child);
  }
  return false;
}
