export type FurnitureFieldContext = { title?: string; chapter?: string; page: number; total?: number };
export function resolveFurnitureFields(value: string, context: FurnitureFieldContext): string {
  const values = { title: context.title ?? "", chapter: context.chapter ?? "", page: String(context.page), total: context.total === undefined ? "" : String(context.total) };
  return value.replace(/\{\{(title|chapter|page|total)\}\}/g, (_, key: keyof typeof values) => values[key]);
}

export function updateFurnitureFields(container: HTMLElement, context: FurnitureFieldContext) {
  for (const span of container.querySelectorAll<HTMLElement>("[data-furniture-field]"))
    span.textContent = resolveFurnitureFields(span.dataset.furnitureField!, context);
}
