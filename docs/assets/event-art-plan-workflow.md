# Story event art plan preparation (prototype)

Issue #93 needs an event-to-scene-to-asset chain before any image generator can be called. The first implemented slice stores two review-only scene plans in `data/assets/event-art-plans.prototype.json` and prepares a deterministic prompt packet:

```powershell
npm run assets:event-plan -- --list
npm run assets:event-plan -- --scene PRO002_peak
npm run assets:event-plan -- --scene AW002_peak --out docs/design-review/aw002-peak-plan.json
```

The packet includes the story event ID, scene ID, explicit asset mapping (currently `null`), prompt source/revision, exact prompt text, SHA-256, and generator/model/seed fields. `--out` creates a new file and refuses to overwrite an existing path. Output remains blocked unless the scene has an explicit matching manifest `storyEventId` + `sceneId`, rights and scene approval are recorded, and a generation backend is configured.

The current plans use anonymous non-identifiable silhouettes because character-image rights are not confirmed. PRO002 follows the shipped story text: the ladle lands safely in an empty bowl; the mentor does not catch it. AW002 depicts the octopus taking Koharu's glove, not the separate EV003 seafood contest. No EV asset is inferred from numeric similarity.

This is **not an image generator** and does not create or approve art. No generation backend is configured. Existing EV001–EV006 generic prompts remain historical catalog entries and are not consumed by this plan command. The plans are unreviewed candidates; asset IDs, approved storyboards, rights, actual image outputs, and in-game capture/review remain outstanding. Do not mark the art or Issue #93 complete from this slice alone.
