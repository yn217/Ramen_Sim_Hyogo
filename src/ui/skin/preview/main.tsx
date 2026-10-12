import { useState } from "react";
import { createRoot } from "react-dom/client";
import { CookingScreenPreview } from "./CookingScreenPreview.js";
import { TitleScreen } from "../title/TitleScreen.js";
import { makeTitleT, type TitleLocale } from "../title/strings.js";
import type { PreviewLang } from "./preview-strings.js";
import { EventBanner, RegionInfoPanel } from "../map/FixedPanels.js";
import "./cooking-preview.css";

const params = new URLSearchParams(location.search);

function TitlePreview({ lang, setLang }: { lang: TitleLocale; setLang: (l: TitleLocale) => void }) {
  const [hasSave, setHasSave] = useState(params.get("save") === "1");
  return (
    <div style={{ background: "#2a1a0e" }}>
      <TitleScreen t={makeTitleT(lang)} locale={lang} reducedMotion={false}
        onSettingsChange={(s) => { setLang(s.locale); }}
        hasStorySave={hasSave} hasCookingSave={hasSave}
        onStartStory={() => setHasSave(true)} onContinueStory={() => undefined}
        onStartCooking={() => setHasSave(true)} onContinueCooking={() => undefined} />
    </div>
  );
}

function MapPreview({ lang }: { lang: PreviewLang }) {
  const ja = lang === "ja";
  return (
    <div style={{ background: "#2a1a0e", minHeight: "100vh", position: "relative", width: "calc(var(--u) * 1920)", height: "calc(var(--u) * 1080)", display: "grid", gridTemplateColumns: "1fr 1fr", alignItems: "center", padding: "0 calc(var(--u) * 40)", gap: "calc(var(--u) * 20)", boxSizing: "border-box" }}>
      <RegionInfoPanel width={760} title={ja ? "青湖の国" : "Aoko"} description={ja ? "穏やかな湖畔の町。鶏ガラの旨味が自慢です。" : "A calm lakeside town known for chicken broth."}
        cards={["★★", "★★★", "★"]} buttons={[{ label: ja ? "戻る" : "Back" }, { label: ja ? "訪れる" : "Visit" }, { label: ja ? "詳細" : "Details" }]} />
      <EventBanner width={900} title={ja ? "秋の収穫祭" : "Autumn Harvest Festival"} body={ja ? "10月12日〜 港で開催" : "From Oct 12 at the harbor"} />
    </div>
  );
}

function App() {
  const [lang, setLang] = useState<PreviewLang>(params.get("lang") === "en" ? "en" : "ja");
  const screen = params.get("screen") ?? "cooking";
  return (
    <>
      {screen === "map" ? <MapPreview lang={lang} /> : screen === "title" ? <TitlePreview lang={lang} setLang={setLang} /> : <CookingScreenPreview lang={lang} />}
      <div className="cp-toolbar"><button type="button" onClick={() => setLang(lang === "ja" ? "en" : "ja")}>{lang === "ja" ? "EN" : "JA"}</button></div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
