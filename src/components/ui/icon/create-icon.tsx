import { createElement, useId, type ComponentType, type ReactNode, type SVGProps } from "react";
import { bodyIndexes } from "./body";

export type IconWeight = "thin" | "light" | "regular" | "bold" | "fill" | "duotone";

export type IconData = readonly (readonly [string, Readonly<Record<string, string | number>>])[];

export type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  size?: number | string;
  weight?: IconWeight;
  mirrored?: boolean;
};

export type Icon = ComponentType<IconProps>;

const VIEW_BOX = 24;

const STROKE_WIDTH: Record<IconWeight, number> = {
  thin: 1,
  light: 1.25,
  regular: 1.5,
  bold: 2,
  fill: 1.5,
  duotone: 1.5,
};

type Paint = { stroke?: string; fill?: string };

/**
 * Todo elemento declara o próprio `fill`: as telas ainda pintam `fill: currentColor` no `svg` do ícone, herança
 * do desenho por preenchimento do Phosphor, e um traço sem `fill` próprio herdaria isso e viraria mancha.
 */
function draw(data: IconData, strokeWidth: number, paint: Paint = {}) {
  return data.map(([tag, { key: _key, ...attrs }], index) => {
    const stroked = attrs.stroke !== undefined;
    const filled = attrs.fill !== undefined && attrs.fill !== "none";
    return createElement(tag, {
      ...attrs,
      ...(stroked && { strokeWidth }),
      ...(stroked && paint.stroke && { stroke: paint.stroke }),
      fill: paint.fill ?? (filled ? (paint.stroke ?? attrs.fill) : "none"),
      key: index,
    });
  });
}

function split(data: IconData) {
  const bodies = bodyIndexes(data);
  return {
    bodyData: data.filter((_, index) => bodies.has(index)),
    details: data.filter((_, index) => !bodies.has(index)),
  };
}

function FillLayers({ data, strokeWidth }: { data: IconData; strokeWidth: number }) {
  const id = `icon-${useId().replace(/[^\w-]/g, "")}`;
  const { bodyData, details } = split(data);
  const area = { maskUnits: "userSpaceOnUse", x: 0, y: 0, width: VIEW_BOX, height: VIEW_BOX } as const;

  if (details.length === 0) return draw(data, strokeWidth, { fill: "currentColor" });

  return (
    <>
      <defs>
        <mask id={`${id}-body`} {...area}>
          <rect width={VIEW_BOX} height={VIEW_BOX} fill="white" />
          {draw(details, strokeWidth, { stroke: "black" })}
        </mask>
        <mask id={`${id}-details`} {...area}>
          <rect width={VIEW_BOX} height={VIEW_BOX} fill="white" />
          {draw(bodyData, 0, { fill: "black" })}
        </mask>
      </defs>
      <g mask={`url(#${id}-body)`}>{draw(bodyData, strokeWidth, { fill: "currentColor" })}</g>
      <g mask={`url(#${id}-details)`}>{draw(details, strokeWidth)}</g>
    </>
  );
}

function layers(data: IconData, weight: IconWeight): ReactNode {
  const strokeWidth = STROKE_WIDTH[weight];

  if (weight === "fill") return <FillLayers data={data} strokeWidth={strokeWidth} />;

  if (weight === "duotone") {
    return (
      <>
        <g opacity={0.2}>{draw(split(data).bodyData, 0, { fill: "currentColor" })}</g>
        {draw(data, strokeWidth)}
      </>
    );
  }

  return draw(data, strokeWidth);
}

export function createIcon(data: IconData, name: string): Icon {
  function GlyphIcon({ size = "1em", weight = "regular", mirrored = false, ...props }: IconProps) {
    const labelled = props["aria-label"] !== undefined || props["aria-labelledby"] !== undefined;
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${VIEW_BOX} ${VIEW_BOX}`}
        width={size}
        height={size}
        fill="none"
        aria-hidden={labelled ? undefined : true}
        focusable={false}
        {...props}
      >
        {mirrored ? <g transform={`matrix(-1 0 0 1 ${VIEW_BOX} 0)`}>{layers(data, weight)}</g> : layers(data, weight)}
      </svg>
    );
  }
  GlyphIcon.displayName = name;
  return GlyphIcon;
}
