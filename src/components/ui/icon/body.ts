import type { IconData } from "./create-icon";

type Box = { minX: number; minY: number; maxX: number; maxY: number };

const COMMAND = /([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g;
const NUMBER = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const ARGS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

function pathBox(d: string): Box | null {
  const box: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  const add = (px: number, py: number) => {
    box.minX = Math.min(box.minX, px);
    box.minY = Math.min(box.minY, py);
    box.maxX = Math.max(box.maxX, px);
    box.maxY = Math.max(box.maxY, py);
  };

  for (const [, command, rest] of d.matchAll(COMMAND)) {
    const type = command.toLowerCase();
    const relative = command !== command.toUpperCase();
    const values = (rest.match(NUMBER) ?? []).map(Number);
    const size = ARGS[type];

    if (type === "z") {
      x = startX;
      y = startY;
      continue;
    }

    for (let index = 0; index + size <= values.length; index += size) {
      const chunk = values.slice(index, index + size);
      const baseX = relative ? x : 0;
      const baseY = relative ? y : 0;

      if (type === "h") {
        x = baseX + chunk[0];
      } else if (type === "v") {
        y = baseY + chunk[0];
      } else if (type === "a") {
        x = baseX + chunk[5];
        y = baseY + chunk[6];
      } else {
        for (let point = 0; point < chunk.length; point += 2) add(baseX + chunk[point], baseY + chunk[point + 1]);
        x = baseX + chunk[chunk.length - 2];
        y = baseY + chunk[chunk.length - 1];
      }
      add(x, y);

      if (type === "m" && index === 0) {
        startX = x;
        startY = y;
      }
    }
  }

  return Number.isFinite(box.minX) ? box : null;
}

function elementArea(tag: string, attrs: Readonly<Record<string, string | number>>) {
  const value = (name: string) => Number(attrs[name] ?? 0);

  if (tag === "circle") return (2 * value("r")) ** 2;
  if (tag === "ellipse") return 4 * value("rx") * value("ry");
  if (tag === "rect") return value("width") * value("height");
  if (tag === "path" && typeof attrs.d === "string") {
    const box = pathBox(attrs.d);
    return box ? (box.maxX - box.minX) * (box.maxY - box.minY) : 0;
  }
  return 0;
}

const CURVE = /[CcSsQqTtAaZz]/;
const TWIN_SHARE = 0.5;

function isShape(tag: string, attrs: Readonly<Record<string, string | number>>) {
  if (tag === "path") return typeof attrs.d === "string" && CURVE.test(attrs.d);
  return tag === "circle" || tag === "ellipse" || tag === "rect";
}

const cache = new WeakMap<IconData, ReadonlySet<number>>();

/**
 * O corpo é o que o peso `fill` pinta por dentro e o `duotone` tinge: as formas fechadas maiores do desenho.
 * Traço reto, como raio de sol ou risco de texto, nunca é corpo. Formas gêmeas, como as barras da pausa e as
 * metades da ampulheta, entram juntas.
 */
export function bodyIndexes(data: IconData): ReadonlySet<number> {
  const cached = cache.get(data);
  if (cached) return cached;

  const areas = data.map(([tag, attrs]) => ({ area: elementArea(tag, attrs), shape: isShape(tag, attrs) }));
  const shapes = areas.some(({ shape, area }) => shape && area > 0) ? areas.map(({ shape, area }) => (shape ? area : 0)) : areas.map(({ area }) => area);
  const largest = Math.max(...shapes);
  const bodies = new Set(shapes.flatMap((area, index) => (area > 0 && area >= largest * TWIN_SHARE ? [index] : [])));
  if (bodies.size === 0) bodies.add(0);

  cache.set(data, bodies);
  return bodies;
}
