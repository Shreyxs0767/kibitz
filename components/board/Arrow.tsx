import { squareXY } from "@/lib/board/pieces";

export interface BoardArrow {
  from: string;
  to: string;
  color: string;
}

/** An arrow between two squares, drawn in board units (one square = 1). Knight moves bend. */
export function ArrowPath({ arrow, flipped }: { arrow: BoardArrow; flipped: boolean }) {
  const a = squareXY(arrow.from, flipped);
  const b = squareXY(arrow.to, flipped);
  const ax = a.x + 0.5;
  const ay = a.y + 0.5;
  const bx = b.x + 0.5;
  const by = b.y + 0.5;
  const dx = bx - ax;
  const dy = by - ay;
  const knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);

  // Corner point for knight moves: go the long way first
  const points: [number, number][] = knight
    ? Math.abs(dy) > Math.abs(dx)
      ? [[ax, ay], [ax, by], [bx, by]]
      : [[ax, ay], [bx, ay], [bx, by]]
    : [[ax, ay], [bx, by]];

  // Stop the shaft short so the head sits nicely inside the target square
  const [px, py] = points[points.length - 2];
  const len = Math.hypot(bx - px, by - py);
  const ux = (bx - px) / len;
  const uy = (by - py) / len;
  const head = 0.42;
  const tipX = bx - ux * 0.08;
  const tipY = by - uy * 0.08;
  const baseX = tipX - ux * head;
  const baseY = tipY - uy * head;
  const shaft = [...points.slice(0, -1), [baseX + ux * 0.02, baseY + uy * 0.02]]
    .map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`)
    .join(" ");
  const w = 0.2;
  const nx = -uy;
  const ny = ux;
  const headPath = `M${tipX} ${tipY} L${baseX + nx * w} ${baseY + ny * w} L${baseX - nx * w} ${baseY - ny * w} Z`;

  return (
    <g opacity={0.82}>
      <path d={shaft} style={{ stroke: arrow.color }} strokeWidth={0.15} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={headPath} style={{ fill: arrow.color }} />
    </g>
  );
}
