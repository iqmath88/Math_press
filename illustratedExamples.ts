import type { JSONContent } from "@tiptap/core";
import { createLayout } from "./layoutStudio";

export function illustratedColumns(preset: string, ...columns: JSONContent[][]): JSONContent {
  const layout = createLayout(preset);
  return { ...layout, content: layout.content?.map((column, index) => ({
    ...column, content: columns[index]?.length ? columns[index] : column.content,
  })) };
}

export const illustratedLayouts = [
  ["equal", "شرح ورسم بالعرض نفسه", [1, 1]],
  ["wide-right", "شرح 60% ورسم 40%", [3, 2]],
  ["wide-left", "رسم يميناً وشرح يساراً", [2, 3]],
  ["two-thirds-right", "شرح 70% ورسم 30%", [7, 3]],
  ["two-thirds-left", "رسم يميناً وشرح يساراً بنسبة 30/70", [3, 7]],
  ["three", "ثلاثة رسوم متجاورة", [1, 1, 1]],
  ["stack-text-first", "النص أعلى والرسم أسفل", [1, 1]],
  ["stack-graphic-first", "الرسم أعلى والنص أسفل", [1, 1]],
  ["stack-center", "رسم بين فقرتين", [1, 1, 1]],
  ["figure-comparison", "رسمان متجاوران للمقارنة", [1, 1]],
  ["question-side", "رسم بجانب منطوق السؤال", [3, 2]],
  ["solution-side", "رسم بجانب خطوات الحل", [7, 3]],
  ["step-figure", "رسم مستقل لكل خطوة", [3, 2]],
  ["stack-before-after", "رسم قبل الحل ورسم بعده", [1, 1, 1]],
] as const;
