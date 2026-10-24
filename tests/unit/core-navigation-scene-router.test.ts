import { describe, expect, it } from "vitest";
import { DEFAULT_TRANSITIONS, SceneRouter, validateTransitionTable } from "../../src/core/navigation/scene-router.js";

describe("SceneRouter transitions", () => {
  it("follows the main loop map -> cooking -> tasting -> cooking -> shop -> result -> map", () => {
    const router = new SceneRouter({ initial: "map" });
    for (const scene of ["cooking", "tasting", "cooking", "shop", "result", "map"] as const) {
      expect(router.navigate(scene)).toMatchObject({ ok: true, scene });
    }
    expect(router.scene).toBe("map");
  });

  it("refuses edges that are not in the table", () => {
    const router = new SceneRouter({ initial: "map" });
    expect(router.navigate("shop")).toEqual({ ok: false, code: "transition_not_allowed" });
    expect(router.navigate("map")).toEqual({ ok: false, code: "transition_not_allowed" });
    expect(router.navigate("nope" as never)).toEqual({ ok: false, code: "unknown_scene" });
    expect(router.scene).toBe("map");
  });

  it("dialogue returns to the scene it was entered from and leaves the origin scene untouched", () => {
    const router = new SceneRouter({ initial: "map" });
    router.navigate("cooking");
    expect(router.navigate("dialogue")).toMatchObject({ ok: true, scene: "dialogue" });
    expect(router.frames.map((frame) => frame.sceneId)).toEqual(["cooking", "dialogue"]);
    expect(router.navigate("map")).toEqual({ ok: false, code: "return_target_mismatch" });
    expect(router.returnFromDialogue()).toMatchObject({ ok: true, scene: "cooking" });
    expect(router.frames.map((frame) => frame.sceneId)).toEqual(["cooking"]);
  });

  it("refuses to enter dialogue from a scene the table does not allow", () => {
    const router = new SceneRouter({ initial: "map" });
    router.navigate("procurement");
    expect(router.navigate("dialogue")).toEqual({ ok: false, code: "transition_not_allowed" });
  });

  it("does not let a modal be bypassed by navigation unless modals are closed explicitly", () => {
    const router = new SceneRouter({ initial: "cooking" });
    router.pushModal("settings");
    expect(router.navigate("tasting")).toEqual({ ok: false, code: "modal_open" });
    expect(router.navigate("tasting", { closeModals: true })).toMatchObject({ ok: true, scene: "tasting" });
    expect(router.modes.layers).toEqual([]);
  });

  it("does not let caller mutation of a pushed layer change pointer routing or bypass a modal", () => {
    const router = new SceneRouter({ initial: "cooking" });
    const modal = { kind: "modal" as const, id: "settings", backdrop: "opaque" as const };
    expect(router.modes.push(modal)).toEqual({ ok: true });

    (modal as { kind: string; id: string; backdrop: string }).kind = "overlay";
    modal.id = "renamed-outside";

    expect(router.modes.hasModal).toBe(true);
    expect(router.modes.routePointer()).toEqual({ target: "modal", layerId: "settings" });
    expect(router.navigate("tasting")).toEqual({ ok: false, code: "modal_open" });
    expect(router.popLayer("settings")).toEqual({ ok: true });
  });

  it("returns detached layer snapshots so mutating an inspected layer cannot change the stack", () => {
    const router = new SceneRouter({ initial: "cooking" });
    router.pushModal("settings");

    const top = router.modes.top as { kind: string; id: string; backdrop: string };
    top.kind = "overlay";
    top.id = "renamed-top";
    const listed = router.modes.layers[0] as { kind: string; id: string; backdrop: string };
    listed.kind = "overlay";
    listed.id = "renamed-list";
    const topModal = router.modes.topModal as { kind: string; id: string; backdrop: string };
    topModal.id = "renamed-modal";

    expect(router.modes.layers).toEqual([{ kind: "modal", id: "settings", backdrop: "opaque" }]);
    expect(router.modes.routePointer()).toEqual({ target: "modal", layerId: "settings" });
    expect(router.popLayer("settings")).toEqual({ ok: true });
  });

  it("overlays do not block navigation", () => {
    const router = new SceneRouter({ initial: "cooking" });
    router.pushOverlay("dish-effect");
    expect(router.navigate("tasting")).toMatchObject({ ok: true });
  });

  it("user operation: opening a conversation from cooking and returning keeps the cooking scene and its generation moves forward", () => {
    const router = new SceneRouter({ initial: "map" });
    router.navigate("cooking");
    router.pushOverlay("emotion-fx");
    router.navigate("dialogue");
    router.returnFromDialogue();
    expect(router.scene).toBe("cooking");
    expect(router.modes.layers.map((layer) => layer.id)).toEqual([]);
  });
});

describe("SceneRouter stale async responses", () => {
  it("accepts a response that belongs to the current scene generation", () => {
    const router = new SceneRouter({ initial: "map" });
    router.navigate("cooking");
    const ticket = router.ticket();
    expect(router.accept(ticket, "scores")).toEqual({ ok: true, value: "scores" });
  });

  it("discards a response that arrives after leaving and re-entering the same scene", () => {
    const router = new SceneRouter({ initial: "map" });
    router.navigate("cooking");
    const staleTicket = router.ticket();
    router.navigate("tasting");
    router.navigate("cooking");
    expect(router.scene).toBe("cooking");
    expect(router.isCurrent(staleTicket)).toBe(false);
    expect(router.accept(staleTicket, "old-score")).toEqual({ ok: false, code: "stale_response" });
  });

  it("discards a response from a dialogue that was returned from", () => {
    const router = new SceneRouter({ initial: "map" });
    router.navigate("cooking");
    const ticket = router.ticket();
    router.navigate("dialogue");
    router.returnFromDialogue();
    expect(router.accept(ticket, "late")).toEqual({ ok: false, code: "stale_response" });
  });

  it("generation increases on every successful transition and not on refused ones", () => {
    const router = new SceneRouter({ initial: "map" });
    const start = router.generation;
    router.navigate("shop");
    expect(router.generation).toBe(start);
    router.navigate("cooking");
    expect(router.generation).toBe(start + 1);
  });
});

describe("transition table validation", () => {
  it("the default table has no unreachable scenes and no soft-locks", () => {
    expect(validateTransitionTable(DEFAULT_TRANSITIONS)).toEqual([]);
  });

  it("reports a scene that cannot return to the map", () => {
    const broken = { ...DEFAULT_TRANSITIONS, tasting: [] as const };
    expect(validateTransitionTable(broken)).toContain("softlock:tasting");
  });

  it("reports a scene that cannot be reached from title", () => {
    const broken = { ...DEFAULT_TRANSITIONS, title: [] as const };
    expect(validateTransitionTable(broken)).toContain("unreachable:map");
  });
});
