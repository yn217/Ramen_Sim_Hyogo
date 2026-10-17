import { createRoot } from "react-dom/client";
import { CookingWorkbenchScreen } from "./ui/cooking/PlayableApp.js";
import "./ui/cooking/playable-app.css";
import { GamepadNavigator } from "./ui/input/GamepadNavigator.js";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("app_root_missing");

createRoot(rootElement).render(<><CookingWorkbenchScreen /><GamepadNavigator /></>);
