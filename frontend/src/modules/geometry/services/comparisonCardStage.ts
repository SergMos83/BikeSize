/**
 * Vector-crisp tubular stage of the comparison PNG card.
 *
 * Both contours are solved by `computeFrameNodes` and aligned by
 * `alignFrameNodes`, so the shared ground / BB reference and the real wheelbase
 * survive into the exported image. Drawn with plain Canvas 2D primitives —
 * dashed wheels, solid tubes, a dashed ground line and the BB markers.
 */
import type { CatalogFrame } from '../types/geometry.types';
import { computeFrameNodes, type FrameNodes } from '../svg/frameNodes';
import { alignFrameNodes, type FrameAlignment } from '../svg/frameAlignment';
import { buildFrameViewport } from '../svg/frameViewport';
import { PNG_WIDTH } from './comparisonCardTheme';

/** One legend entry / contour of the card. */
export interface LegendEntry {
  frame: CatalogFrame;
  accent: string;
}

type Joint = 'bb' | 'htTop' | 'htBot' | 'stTop' | 'rearAxle' | 'frontAxle';

/** Tube order, endpoints and stroke width of the slim card contour. */
const TUBES: readonly [Joint, Joint, number][] = [
  ['htBot', 'bb', 7],
  ['htTop', 'stTop', 6],
  ['bb', 'stTop', 6],
  ['htTop', 'htBot', 7],
  ['bb', 'rearAxle', 4],
  ['stTop', 'rearAxle', 3.5],
  ['htBot', 'frontAxle', 4],
];

/** Rounded rectangle path shared by the card frame, badge and stage. */
export function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

interface StagePalette {
  stage: string;
  line: string;
  muted: string;
}

export function drawStage(
  ctx: CanvasRenderingContext2D,
  entries: LegendEntry[],
  alignment: FrameAlignment,
  palette: StagePalette,
): void {
  const stage = { x: 40, y: 200, w: PNG_WIDTH - 80, h: 300 };
  roundedRect(ctx, stage.x, stage.y, stage.w, stage.h, 18);
  ctx.fillStyle = palette.stage;
  ctx.fill();
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const nodesList = entries.map((entry) => alignFrameNodes(computeFrameNodes(entry.frame), alignment));
  const vp = buildFrameViewport(nodesList, {
    maxWidth: stage.w - 46,
    maxHeight: stage.h - 46,
    padding: 20,
    topPadding: 18,
  });
  const scale = Math.abs(vp.project({ x: 1000, y: 0 }).x - vp.project({ x: 0, y: 0 }).x) / 1000;

  ctx.save();
  ctx.translate(stage.x + (stage.w - vp.width) / 2, stage.y + (stage.h - vp.height) / 2);

  // Shared dashed ground reference.
  const groundY = Math.min(...nodesList.map((nodes) => nodes.groundY));
  const groundLeft = Math.min(...nodesList.map((nodes) => nodes.frontAxle.x - nodes.wheelRadiusMm));
  const groundRight = Math.max(...nodesList.map((nodes) => nodes.rearAxle.x + nodes.wheelRadiusMm));
  const start = vp.project({ x: groundLeft, y: groundY });
  const end = vp.project({ x: groundRight, y: groundY });
  ctx.strokeStyle = palette.muted;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  entries.forEach((entry, index) => {
    const nodes: FrameNodes = nodesList[index];
    const rear = vp.project(nodes.rearAxle);
    const front = vp.project(nodes.frontAxle);
    ctx.strokeStyle = entry.accent;
    ctx.fillStyle = entry.accent;

    // Dashed wheels.
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    for (const axle of [rear, front]) {
      ctx.beginPath();
      ctx.arc(axle.x, axle.y, nodes.wheelRadiusMm * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Tubular frame.
    ctx.globalAlpha = 0.95;
    ctx.lineCap = 'round';
    for (const [from, to, width] of TUBES) {
      const a = vp.project(nodes[from]);
      const b = vp.project(nodes[to]);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    const bb = vp.project(nodes.bb);
    ctx.beginPath();
    ctx.arc(bb.x, bb.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  ctx.restore();
}
