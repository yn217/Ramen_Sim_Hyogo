# Free Cooking launch-source comparison

This comparison was collected without modifying, committing, resetting, merging, stashing, or cleaning the source worktree before the investigation.

| Capture | Source | Result |
|---|---|---|
| [Previous capture](good-previous-capture/free-1600x900.png) | `http://127.0.0.1:5174/`, commit `c8e74899c9d85d90cf4ee92deb59ea3ee92b6d66` | Earlier screenshot already present in the repository |
| [Current dirty worktree](bad-current-dirty/free-1600x900.png) | `http://127.0.0.1:5174/`, commit `b820d686fb5d9ac00e7769a8b55807c5ebc8c880`, dirty | Reproduced with Playwright; visually matches the previous capture |

## Launch-source findings

- The active repository worktree is `F:\Cordex_OpenAI\ゲーム製作\ラーメン製作_兵庫` on `codex/vessel-aware-pixi`.
- Port 5174 (PID 31456) was launched from that worktree and is the matching app URL.
- Port 5173 (PID 3868) was launched from `F:\Cordex_OpenAI\ゲーム製作_兵庫`, a separate copy without the current `src/ui/cooking/PlatingCanvas.tsx`; its title screen did not expose the Free Cooking control, so it is not the matching source for the requested screen.
- The current matching worktree has uncommitted changes in `PlatingCanvas.tsx`, `PlayableApp.tsx`, `TastingPixiStage.tsx`, and related tests/assets. These remain untouched.
- The suspected change surface is the uncommitted Pixi/composite-pending logic in `PlatingCanvas.tsx`, but this audit did not reproduce a distinct bad visual state on the default Free Cooking bowl. No UI fix is included.

See the adjacent `metadata.md` files for branch, HEAD, dirty-state, URL, mode, and vessel details.
