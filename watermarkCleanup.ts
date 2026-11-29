export function clearBackground(data: ImageData, color: string, tolerance: number) {
  const { data: pixels, width, height } = data;
  const rgb = [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16));
  const queue = new Int32Array(width * height);
  const visited = new Uint8Array(queue.length);
  let head = 0;
  let tail = 0;
  let removed = 0;
  const visit = (x: number, y: number) => {
    const i = y * width + x;
    if (visited[i]) return;
    visited[i] = 1;
    const offset = i * 4;
    const alpha = pixels[offset + 3];
    const distance = Math.max(Math.abs(rgb[0] - pixels[offset]), Math.abs(rgb[1] - pixels[offset + 1]),
      Math.abs(rgb[2] - pixels[offset + 2]));
    if (alpha && distance > tolerance) return;
    queue[tail++] = i;
    if (alpha) {
      pixels[offset + 3] = 0;
      removed++;
    }
  };
  for (let x = 0; x < width; x++) { visit(x, 0); visit(x, height - 1); }
  for (let y = 0; y < height; y++) { visit(0, y); visit(width - 1, y); }
  while (head < tail) {
    const i = queue[head++];
    const x = i % width;
    const y = Math.floor(i / width);
    if (x > 0) visit(x - 1, y);
    if (x + 1 < width) visit(x + 1, y);
    if (y > 0) visit(x, y - 1);
    if (y + 1 < height) visit(x, y + 1);
  }
  return removed;
}

export async function processWatermark(source: string, color?: string, tolerance = 24) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("تعذّر تحليل بكسلات الشعار.");
  try {
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const transparent = data.data.some((value, i) => i % 4 === 3 && value < 255);
    if (!color) return { transparent, removed: 0, png: source };
    const removed = clearBackground(data, color, tolerance);
    ctx.putImageData(data, 0, 0);
    return { transparent, removed, png: canvas.toDataURL("image/png") };
  } finally {
    canvas.width = canvas.height = 0;
  }
}
