/**
 * Double-walled tubular frame renderer.
 *
 * Every tube is layered three times: a solid slot-colour outer stroke, a
 * card-coloured inner cutout (both round-capped, which produces the parallel
 * walls) and a subtle same-colour centreline. The cutout keeps the tube hollow
 * while the centreline keeps both overlaid contours readable at once.
 */
import type { Vec } from '../services/bikeGeometry';
import type { FrameNodes } from '../svg/frameNodes';

export interface TubularFramePathProps {
  nodes: FrameNodes;
  project: (point: Vec) => Vec;
  color: string;
}

type TubeNode = 'bb' | 'htTop' | 'htBot' | 'stTop' | 'rearAxle' | 'frontAxle';

interface Tube {
  id: string;
  from: TubeNode;
  to: TubeNode;
  /** Outer diameter in SVG pixels: thicker main triangle, thinner stays. */
  diameter: number;
}

const TUBES: readonly Tube[] = [
  { id: 'down-tube', from: 'htBot', to: 'bb', diameter: 5.4 },
  { id: 'top-tube', from: 'htTop', to: 'stTop', diameter: 4.2 },
  { id: 'seat-tube', from: 'bb', to: 'stTop', diameter: 4.2 },
  { id: 'head-tube', from: 'htTop', to: 'htBot', diameter: 5.2 },
  { id: 'chainstay', from: 'bb', to: 'rearAxle', diameter: 2.9 },
  { id: 'seatstay', from: 'stTop', to: 'rearAxle', diameter: 2.7 },
  { id: 'fork-blade', from: 'htBot', to: 'frontAxle', diameter: 3.2 },
];

/** Half of the visible wall thickness in SVG pixels. */
const WALL = 1.05;

export function TubularFramePath({ nodes, project, color }: TubularFramePathProps) {
  return (
    <g
      data-contour={color}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {TUBES.map((tube) => {
        const start = project(nodes[tube.from]);
        const end = project(nodes[tube.to]);
        const inner = Math.max(tube.diameter - WALL * 2, 0.8);
        return (
          <g key={tube.id} data-tube={tube.id}>
            {/* Outer wall in the slot colour. */}
            <line
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke={color}
              strokeWidth={tube.diameter}
              strokeOpacity="0.92"
            />
            {/* Background cutout: leaves two parallel walls instead of a wire. */}
            <line
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke="var(--c-card)"
              strokeWidth={inner}
              strokeOpacity="0.86"
            />
            {/* Sub-pixel centreline: keeps the second contour visible on overlap. */}
            <line
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke={color}
              strokeWidth="0.7"
              strokeOpacity="0.6"
            />
          </g>
        );
      })}
      {nodes.seatMastTop ? (
        <g data-tube="seat-mast">
          <line
            x1={project(nodes.stTop).x}
            y1={project(nodes.stTop).y}
            x2={project(nodes.seatMastTop).x}
            y2={project(nodes.seatMastTop).y}
            stroke={color}
            strokeWidth="3.4"
            strokeOpacity="0.92"
          />
          <line
            x1={project(nodes.stTop).x}
            y1={project(nodes.stTop).y}
            x2={project(nodes.seatMastTop).x}
            y2={project(nodes.seatMastTop).y}
            stroke="var(--c-card)"
            strokeWidth="1.3"
            strokeOpacity="0.86"
          />
        </g>
      ) : null}
    </g>
  );
}

export default TubularFramePath;
