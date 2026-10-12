import { useState, type CSSProperties, type ReactNode } from "react";
import { getRole, partUrl, skin, statePart, type NineSliceRole, type Rect, type StateSpriteRole } from "./skin-data.js";
import "./skin.css";

/** Image part with a visible, labelled placeholder when the file is missing or fails to load. */
export function SkinImage({ partId, alt = "", style, className }: { partId: string; alt?: string; style?: CSSProperties; className?: string }) {
  const url = partUrl(partId);
  const [failed, setFailed] = useState(false);
  if (!url || failed) {
    return <div className={`skin-img-missing ${className ?? ""}`} style={style} role={alt ? "img" : undefined} aria-label={alt || undefined} data-missing-part={partId}>{partId}</div>;
  }
  return <img className={`skin-img ${className ?? ""}`} style={style} src={url} alt={alt} draggable={false} onError={() => setFailed(true)} />;
}

/** Percent rectangle of `rect` inside a part of `size`, for absolutely positioned overlays (text, icons, fills). */
export function rectStyle(rect: Rect, size: [number, number]): CSSProperties {
  return { position: "absolute", left: `${(rect.x / size[0]) * 100}%`, top: `${(rect.y / size[1]) * 100}%`, width: `${(rect.w / size[0]) * 100}%`, height: `${(rect.h / size[1]) * 100}%` };
}

/** Width in CSS for a design-pixel width at the 1920x1080 reference. */
export const designWidth = (px: number): string => `calc(var(--u) * ${px})`;

export type SpriteState = "normal" | "hover" | "pressed" | "disabled" | "selected" | "empty" | "locked";

export interface SpriteButtonProps {
  role: string;
  variant: string;
  /** Design-pixel width at 1920x1080. */
  width: number;
  label?: ReactNode;
  /** Accessible name when the artwork has no label of its own. */
  ariaLabel?: string;
  disabled?: boolean;
  selected?: boolean;
  onPress?: () => void;
  className?: string;
  /** Extra state-independent overlay (e.g. an ingredient image) positioned over the sprite. */
  children?: ReactNode;
}

/**
 * Button drawn entirely from state images (normal / hover / pressed / disabled). The label is real text
 * placed inside the part's labelRect, so JA/EN switching never touches the artwork.
 */
export function SpriteButton({ role, variant, width, label, ariaLabel, disabled, selected, onPress, className, children }: SpriteButtonProps) {
  const def = getRole(role, "stateSprite") as StateSpriteRole;
  const [hover, setHover] = useState(false);
  const [down, setDown] = useState(false);
  const [focus, setFocus] = useState(false);
  const state: string = disabled ? "disabled" : down ? "pressed" : selected && def.states["selected"] ? "selected" : hover ? "hover" : "normal";
  const partId = statePart(def, variant, state);
  return (
    <button
      type="button"
      className={`skin-sprite-button ${className ?? ""}`}
      style={{ width: designWidth(width) }}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={selected === undefined ? undefined : selected}
      data-state={state}
      data-role={role}
      data-variant={variant}
      onClick={() => onPress?.()}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => { setHover(false); setDown(false); }}
      onPointerDown={() => setDown(true)}
      onPointerUp={() => setDown(false)}
      onFocus={(event) => setFocus(event.currentTarget.matches(":focus-visible"))}
      onBlur={() => setFocus(false)}
    >
      <SkinImage partId={partId} />
      {label !== undefined && def.labelRect ? <span className="skin-sprite-label" style={{ ...rectStyle(def.labelRect, def.size), fontSize: `calc(var(--u) * ${Math.max(14, width * 0.078)})` }}>{label}</span> : null}
      {children}
      {focus ? <span className="skin-focus-ring" aria-hidden="true" /> : null}
    </button>
  );
}

export interface NineSliceFrameProps {
  role: string;
  /** Design-pixel scale: 1 means the part is drawn at `scale` x its source size / (source px per design px). */
  scale: number;
  width: number | string;
  height?: number | string;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * 9-slice window. The image is used as a CSS border-image (corners fixed, edges stretched, centre kept via `fill`),
 * so the parchment/wood art is never redrawn. `scale` converts source pixels to design pixels (e.g. 0.18).
 */
export function NineSliceFrame({ role, scale, width, height, children, className, style }: NineSliceFrameProps) {
  const def = getRole(role, "nineSlice") as NineSliceRole;
  const url = partUrl(def.part);
  const s = def.slice;
  const px = (n: number) => `calc(var(--u) * ${(n * scale).toFixed(2)})`;
  const css: CSSProperties = {
    width: typeof width === "number" ? designWidthPx(width) : width,
    height: typeof height === "number" ? designWidthPx(height) : height,
    borderWidth: `${px(s.top)} ${px(s.right)} ${px(s.bottom)} ${px(s.left)}`,
    borderImageSource: url ? `url(${url})` : undefined,
    borderImageSlice: `${s.top} ${s.right} ${s.bottom} ${s.left} fill`,
    borderImageWidth: `${px(s.top)} ${px(s.right)} ${px(s.bottom)} ${px(s.left)}`,
    borderImageRepeat: "stretch",
    ...style,
  };
  return <div className={`skin-nine ${className ?? ""}`} style={css} data-role={role} data-missing-part={url ? undefined : def.part}><div className="skin-nine-content">{children}</div></div>;
}

const designWidthPx = (px: number): string => `calc(var(--u) * ${px})`;

export { skin };
