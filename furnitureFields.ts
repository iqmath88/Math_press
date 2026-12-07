export type FurnitureFieldContext = { title?: string; chapter?: string; lesson?: string; chapterNumber?: number; page: number; total?: number };
export function resolveFurnitureFields(value: string, context: FurnitureFieldContext): string {
  const values = { title: context.title ?? "", chapter: context.chapter ?? "", lesson: context.lesson ?? "", chapterNumber: String(context.chapterNumber ?? ""), page: String(context.page), total: context.total === undefined ? "" : String(context.total) };
  return value.replace(/\{\{(title|chapter|lesson|chapterNumber|page|total)\}\}/g, (_, key: keyof typeof values) => values[key]);
}

export function updateFurnitureFields(container: HTMLElement, context: FurnitureFieldContext) {
  for (const span of container.querySelectorAll<HTMLElement>("[data-furniture-field]"))
    span.textContent = resolveFurnitureFields(span.dataset.furnitureField!, context);
}
