const key = "mathpress.academic-colors.v1";
type History = { recent: string[]; favorites: string[] };
const empty = (): History => ({ recent: [], favorites: [] });

export function readAcademicColors(): History {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null");
    const colors = (values: unknown) => Array.isArray(values)
      ? [...new Set(values.filter((color): color is string => typeof color === "string" && /^#[\da-f]{6}$/i.test(color)))].slice(0, 16)
      : [];
    return { recent: colors(data?.recent), favorites: colors(data?.favorites) };
  } catch { return empty(); }
}

export function storeAcademicColor(color: string, favorite = false): History {
  const history = readAcademicColors();
  const field = favorite ? "favorites" : "recent";
  const present = history[field].includes(color);
  const remaining = history[field].filter(value => value !== color);
  history[field] = favorite && present ? remaining : [color, ...remaining].slice(0, 16);
  try { localStorage.setItem(key, JSON.stringify(history)); } catch { /* The document remains editable when storage is unavailable. */ }
  return history;
}
