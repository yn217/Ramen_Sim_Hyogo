import { createRoot } from "react-dom/client";
import { CookingWorkbenchScreen } from "./ui/cooking/PlayableApp.js";
import "./ui/cooking/playable-app.css";
import { GamepadNavigator } from "./ui/input/GamepadNavigator.js";
import { ScreenTransition } from "./ui/fx/ScreenTransition.js";
import { KitchenTutorial } from "./ui/fx/KitchenTutorial.js";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("app_root_missing");

createRoot(rootElement).render(<><CookingWorkbenchScreen /><ScreenTransition /><KitchenTutorial /><GamepadNavigator /></>);
