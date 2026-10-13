import { useState, type CSSProperties, type ReactNode } from "react";
import { NineSliceFrame, SkinImage, SpriteButton } from "../primitives.js";
import { CookingTabs } from "../cooking/CookingTabs.js";
import { IngredientCard } from "../cooking/IngredientCard.js";
import { ToppingSlotGrid12, type ToppingSlotView } from "../cooking/ToppingSlotGrid12.js";
import { StatusGauge } from "../hud/StatusGauge.js";
import { Hud } from "../hud/Hud.js";
import { TopMenuTabs } from "../hud/TopMenuTabs.js";
import { CategoryChips, type CategoryId } from "../cooking/CategoryChips.js";
import { createT } from "../cooking/strings.js";
import { createHudTranslate } from "../hud/strings.js";
import { PREVIEW_STRINGS, type PreviewLang } from "./preview-strings.js";

// ---- real art already in the repository (asset ids from data/assets/asset-manifest.json) ---------------------------------
const imageUrls = import.meta.glob(["../../../../assets/backgrounds/harbor-kitchen-20261012.png", "../../../../assets/food/ingredients/ing0*.png", "../../../../assets/food/bowls/bwl001.png", "../../../../assets/characters/portraits/ch001/*.png"], { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const url = (path: string): string => imageUrls[`../../../../${path}`] ?? "";

const INGREDIENTS = [
  { id: "ING001", name: "player.ing001", file: "ing001", stock: 12 },
  { id: "ING002", name: "player.ing002", file: "ing002", stock: 8 },
  { id: "ING003", name: "player.ing003", file: "ing003", stock: 24 },
  { id: "ING008", name: "player.ing008", file: "ing008", stock: 18 },
  { id: "ING007", name: "player.ing007", file: "ing007", stock: 15 },
  { id: "ING006", name: "player.ing006", file: "ing006", stock: 9 },
  { id: "ING009", name: "player.ing009", file: "ing009", stock: 11 },
  { id: "ING010", name: "player.ing010", file: "ing010", stock: 14 },
  { id: "ING011", name: "player.ing011", file: "ing011", stock: 6 },
] as const;

/** Absolutely positioned box in 1920x1080 design pixels (scaled by --u). */
function Box({ x, y, w, h, children, style, z = 1 }: { x: number; y: number; w?: number; h?: number; children?: ReactNode; style?: CSSProperties; z?: number }) {
  const px = (n: number) => `calc(var(--u) * ${n})`;
  return <div style={{ position: "absolute", left: px(x), top: px(y), width: w === undefined ? undefined : px(w), height: h === undefined ? undefined : px(h), zIndex: z, ...style }}>{children}</div>;
}

export function CookingScreenPreview({ lang }: { lang: PreviewLang }) {
  const t = createT(lang);
  const ht = createHudTranslate(lang);
  const s = PREVIEW_STRINGS[lang];
  const pt = (key: string): string => s[key] ?? ht(key);
  const [category, setCategory] = useState<CategoryId>("all");
  const [tab, setTab] = useState<"recipe" | "broth" | "vessel" | "toppings">("recipe");
  const [selectedIngredient, setSelectedIngredient] = useState<string | null>("ING001");
  const [selectedSlot, setSelectedSlot] = useState<number | null>(0);
  const [slots, setSlots] = useState<(ToppingSlotView | undefined)[]>(() => [
    { id: "ING001", imageSrc: url("assets/food/ingredients/ing001.png"), name: s["player.ing001"] ?? "" },
    { id: "ING002", imageSrc: url("assets/food/ingredients/ing002.png"), name: s["player.ing002"] ?? "" },
    { id: "ING003", imageSrc: url("assets/food/ingredients/ing003.png"), name: s["player.ing003"] ?? "" },
    ...Array.from({ length: 9 }, () => undefined),
  ]);
  const used = slots.filter(Boolean).length;
  const bg = url("assets/backgrounds/harbor-kitchen-20261012.png");
  const bowl = url("assets/food/bowls/bwl001.png");
  const koharu = url("assets/characters/portraits/ch001/CH001_base_standing.png");

  const addToSelectedSlot = (id: string) => {
    setSelectedIngredient(id);
    const entry = INGREDIENTS.find((i) => i.id === id);
    if (!entry) return;
    const target = selectedSlot ?? slots.findIndex((x) => !x);
    if (target < 0) return;
    setSlots((current) => current.map((slot, index) => (index === target ? { id, imageSrc: url(`assets/food/ingredients/${entry.file}.png`), name: s[entry.name] ?? "" } : slot)));
  };

  return (
    <div className="cooking-preview-stage" data-lang={lang} style={{ position: "relative", width: "calc(var(--u) * 1920)", height: "calc(var(--u) * 1080)", overflow: "hidden", background: "#2a1c12" }}>
      {bg ? <img src={bg} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", filter: "saturate(0.95)" }} /> : null}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(40,24,12,0.12), rgba(40,24,12,0.3))" }} aria-hidden="true" />

      {/* Koharu (portrait is rendered only if the file exists locally; otherwise nothing is drawn) */}
      {koharu ? <Box x={-40} y={110} w={560} z={2}><img src={koharu} alt="" style={{ width: "100%", display: "block" }} /></Box> : null}
      <Box x={20} y={790} w={400} z={4}>
        <div style={{ position: "relative" }}>
          <SkinImage partId="ui017-r0c0" />
          <div className="cp-bubble-text">{s["koharu.hint"]}</div>
        </div>
      </Box>

      {/* Top bar: date + money plates, top menu tabs */}
      <Box x={40} y={24} z={5}><Hud day={12} phase="morning" money={12340} t={ht} plateWidth={330} /></Box>
      <Box x={1010} y={14} z={5}><TopMenuTabs selected="cooking" labels={{ map: s["top.map"] ?? "", cooking: s["top.cooking"] ?? "", shop: s["top.shop"] ?? "", festival: s["top.festival"] ?? "" }} /></Box>

      {/* Title sign (no dedicated sign art exists: the name plate frame carries React text) */}
      <Box x={660} y={96} z={4}>
        <NineSliceFrame role="window.namePlate" scale={0.2} width={560} height={120}>
          <div className="cp-title-sign"><strong>{s["title"]}</strong><span>{s["subtitle"]}</span></div>
        </NineSliceFrame>
      </Box>

      {/* Recipe tabs */}
      <Box x={400} y={200} z={5}><CookingTabs selected={tab} onSelect={setTab} t={t} tabWidth={112} /></Box>

      <Box x={392} y={338} z={5}><CategoryChips selected={category} onSelect={(id) => setCategory(id as CategoryId)} labels={{ all: s["cat.all"] ?? "", tare: s["cat.tare"] ?? "", aroma: s["cat.aroma"] ?? "", noodle: s["cat.noodle"] ?? "", topping: s["cat.topping"] ?? "" }} chipWidth={90} /></Box>
      {/* Left: ingredient list */}
      <Box x={388} y={380} w={470} h={610} z={3}>
        <NineSliceFrame role="window.dialogue" scale={0.14} width={470} height={610}>
          <div className="cp-ingredient-grid">
            {INGREDIENTS.map((i) => (
              <div key={i.id} className="cp-ingredient-cell">
                <IngredientCard id={i.id} name={s[i.name]!} imageSrc={url(`assets/food/ingredients/${i.file}.png`)} selected={selectedIngredient === i.id} onSelect={addToSelectedSlot} t={t} width={112} />
                <span className="cp-stock">×{i.stock}</span>
              </div>
            ))}
          </div>
        </NineSliceFrame>
      </Box>

      {/* Center: bowl + preview controls (UI015) */}
      <Box x={872} y={430} w={560} z={3}>{bowl ? <img src={bowl} alt="" style={{ width: "100%", display: "block", filter: "drop-shadow(0 18px 24px rgba(30,16,8,0.45))" }} /> : <SkinImage partId="ui008-r0c0" />}</Box>
      <Box x={900} y={905} z={5} style={{ display: "flex", gap: "calc(var(--u) * 14)" }}>
        <SpriteButton role="button.preview" variant="swapVessel" width={70} ariaLabel={s["preview.swapVessel"] ?? ""} />
        <SpriteButton role="button.preview" variant="sparkle" width={70} ariaLabel={s["preview.auto"] ?? ""} />
        <SpriteButton role="button.preview" variant="refresh" width={70} ariaLabel={s["preview.reset"] ?? ""} />
        <SpriteButton role="button.preview" variant="inspect" width={70} ariaLabel={s["preview.inspect"] ?? ""} />
      </Box>

      {/* Right: recipe, gauges, slots */}
      <Box x={1440} y={150} w={460} h={760} z={3}>
        <NineSliceFrame role="window.dialogue" scale={0.14} width={460} height={760}>
          <div className="cp-recipe">
            <h2>{s["recipe.name"]}</h2>
            <p>{s["recipe.desc"]}</p>
            <div className="cp-gauges">
              <StatusGauge color="red" value={0.88} labelKey="gauge.umami" t={pt} width={400} valueText="88" />
              <StatusGauge color="amber" value={0.76} labelKey="gauge.aroma" t={pt} width={400} valueText="76" />
              <StatusGauge color="blue" value={0.7} labelKey="gauge.body" t={pt} width={400} valueText="70" />
              <StatusGauge color="purple" value={0.92} labelKey="gauge.novelty" t={pt} width={400} valueText="92" />
              <StatusGauge color="green" value={0.68} labelKey="gauge.cost" t={pt} width={400} valueText="68" />
            </div>
            <div className="cp-used"><span>{s["slots.used"]}</span><span>{used}/12</span></div>
            <ToppingSlotGrid12 slots={slots} selectedIndex={selectedSlot} onSelect={setSelectedSlot} t={t} slotWidth={64} />
            <div className="cp-memo"><strong>{s["memo"]}</strong><span>{s["memo.body"]}</span></div>
          </div>
        </NineSliceFrame>
      </Box>

      {/* Bottom-right actions: one press each, no mini-game */}
      <Box x={1180} y={950} z={6} style={{ display: "flex", gap: "calc(var(--u) * 10)" }}>
        <SpriteButton role="button.action" variant="taste" width={210} label={t("cooking.action.taste")} />
        <SpriteButton role="button.action" variant="save" width={210} label={t("cooking.action.save")} />
        <SpriteButton role="button.action" variant="confirm" width={230} label={s["sell"]} />
      </Box>
    </div>
  );
}
