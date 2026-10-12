import { useState } from "react";
import { createRoot } from "react-dom/client";
import { CookingScreenPreview } from "./CookingScreenPreview.js";
import { TitleScreen } from "../title/TitleScreen.js";
import { makeTitleT, type TitleLocale } from "../title/strings.js";
import type { PreviewLang } from "./preview-strings.js";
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

function App() {
  const [lang, setLang] = useState<PreviewLang>(params.get("lang") === "en" ? "en" : "ja");
  const screen = params.get("screen") ?? "cooking";
  return (
    <>
      {screen === "title" ? <TitlePreview lang={lang} setLang={setLang} /> : <CookingScreenPreview lang={lang} />}
      <div className="cp-toolbar"><button type="button" onClick={() => setLang(lang === "ja" ? "en" : "ja")}>{lang === "ja" ? "EN" : "JA"}</button></div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
