import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { audioReleasePlugin } from "./tools/assets/audio-release-plugin.mjs";

export default defineConfig({ plugins: [react(), audioReleasePlugin()] });
