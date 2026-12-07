import type { CoverDesign } from "./coverDesign";
import type { PageFrame } from "./pageFrame";
import type {PageFurniture} from "./pageFurniture";
import type { Watermark } from "./watermark";
import type { PublishingIdentity } from "./creativeDesign";
import type { JSONContent } from "@tiptap/core";

import type { EducationalStyle } from "./educationalStyles";

export type PageSettings = {
  size: "A4" | "A5" | "A3" | "Letter" | "Legal";
  orientation: "portrait" | "landscape";
  marginsMm: { top: number; right: number; bottom: number; left: number };
};

export type MathPressDocument = {
  format: "mathpress";
  schemaVersion: 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16;
  id: string;
  title: string;
  language: "ar";
  direction: "rtl";
  page: PageSettings;
  headerText: string;
  footerText: string;
  showPageNumbers: boolean;
  /** صورة تُرسم خلف كل صفحة (ورق رسمي، إطار، علامة مائية) كـ data URL، أو null. */
  background: string | null;
  /** Optional independent A4 cover, stored as a portable PNG. */
  coverImage?: string;
  coverDesign?: CoverDesign;
  numberingStart?: number;
  watermark?: Watermark;
  pageFrame?: PageFrame;
  pageFurniture?: PageFurniture;
  creativeDesign?: string;
  publishingIdentity?: PublishingIdentity;
  educationalStyles?: EducationalStyle[];
  content: JSONContent;
  updatedAt: string;
};


export function paperDimensions(size: PageSettings["size"], landscape: boolean) {
  const [width,height] = size === "A5" ? [148,210] : size === "A3" ? [297,420] : size === "Letter" ? [215.9,279.4] : size === "Legal" ? [215.9,355.6] : [210,297];
  return landscape ? [height,width] as const : [width,height] as const;
}
