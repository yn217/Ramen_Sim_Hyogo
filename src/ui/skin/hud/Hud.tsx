import { skin } from "../skin-data.js";
import { SkinImage, designWidth, rectStyle } from "../primitives.js";
import type { HudTranslate } from "./strings.js";

type Plate = { part: string; size: [number, number]; content: { x: number; y: number; w: number; h: number } };
// ui005-r0c0 = date plate (landscape medallion), ui005-r1c0 = money plate (pouch). Parchment areas measured on the sheet.
const DATE_PLATE: Plate = { part: "ui005-r0c0", size: skin.parts["ui005-r0c0"]!.size, content: { x: 400, y: 80, w: 1300, h: 185 } };
const MONEY_PLATE: Plate = { part: "ui005-r1c0", size: skin.parts["ui005-r1c0"]!.size, content: { x: 415, y: 100, w: 1240, h: 150 } };

export type HudPhase = "morning" | "noon" | "evening" | "night";

export interface HudProps {
  day: number;
  phase: HudPhase;
  money: number;
  t: HudTranslate;
  /** Design-pixel width of each plate at 1920x1080. */
  plateWidth?: number;
  className?: string;
}

function TextPlate({ plate, text, plateWidth, role }: { plate: Plate; text: string; plateWidth: number; role: string }) {
  return (
    <div className="skin-hud-plate" data-role={role} style={{ position: "relative", width: designWidth(plateWidth) }}>
      <SkinImage partId={plate.part} />
      <span className="skin-hud-text" style={{ ...rectStyle(plate.content, plate.size), fontSize: `calc(var(--u) * ${plateWidth * 0.085})` }}>{text}</span>
    </div>
  );
}

export function Hud({ day, phase, money, t, plateWidth = 300, className }: HudProps) {
  return (
    <div className={`skin-hud ${className ?? ""}`} style={{ display: "flex", gap: designWidth(12), alignItems: "flex-start" }}>
      <TextPlate plate={DATE_PLATE} role="hud.date" plateWidth={plateWidth} text={t("hud.dayLine", { day, phase: t(`hud.phase.${phase}`) })} />
      <TextPlate plate={MONEY_PLATE} role="hud.money" plateWidth={plateWidth} text={`${t("hud.money")} ${t("hud.moneyValue", { amount: money.toLocaleString("en-US") })}`} />
    </div>
  );
}
