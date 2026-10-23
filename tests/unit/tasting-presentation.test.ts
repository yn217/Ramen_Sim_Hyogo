import { describe, expect, it } from "vitest";
import { initialTastingState, tastingReducer, timingFor } from "../../src/ui/cooking/tasting-presentation.js";

const N = 6;
const step = (state: ReturnType<typeof initialTastingState>, event: Parameters<typeof tastingReducer>[1], reduced = false) => tastingReducer(state, event, reduced, N);

describe("tasting presentation state machine", () => {
  it("runs intro -> reveal -> result and reveals the gauges one at a time", () => {
    let state = initialTastingState(false, N);
    expect(state.phase).toBe("intro");
    state = step(state, { type: "introDone" });
    expect(state.phase).toBe("reveal");
    state = step(state, { type: "revealDone" });
    expect(state.phase).toBe("result");
    for (let i = 1; i <= N; i += 1) state = step(state, { type: "gaugeTick", gaugeCount: N });
    expect(state.gaugesShown).toBe(N);
    expect(step(state, { type: "gaugeTick", gaugeCount: N }).gaugesShown).toBe(N);
  });
  it("ignores late or duplicate events (double click, late stage callback)", () => {
    const intro = initialTastingState(false, N);
    expect(step(intro, { type: "revealDone" })).toBe(intro);
    const result = step(step(intro, { type: "skip", gaugeCount: N }), { type: "revealDone" });
    expect(result.phase).toBe("result");
    expect(step(result, { type: "skip", gaugeCount: N })).toBe(result);
  });
  it("skip jumps to the finished result without changing run id", () => {
    const state = step(initialTastingState(false, N), { type: "skip", gaugeCount: N });
    expect(state).toMatchObject({ phase: "result", gaugesShown: N, runId: 1 });
  });
  it("a failed stage goes straight to the still result", () => {
    const state = step(initialTastingState(false, N), { type: "stageFailed" });
    expect(state).toMatchObject({ phase: "result", stageFailed: true });
  });
  it("replay restarts from the top with a new run id; reduced motion starts at the result with every gauge shown", () => {
    const done = step(initialTastingState(false, N), { type: "skip", gaugeCount: N });
    expect(step(done, { type: "replay" })).toMatchObject({ phase: "intro", gaugesShown: 0, runId: 2 });
    expect(initialTastingState(true, N)).toMatchObject({ phase: "result", gaugesShown: N });
    expect(step(done, { type: "replay" }, true)).toMatchObject({ phase: "result", gaugesShown: N, runId: 2 });
    expect(timingFor(true)).toEqual({ introMs: 0, revealMaxMs: 0, gaugeStepMs: 0 });
  });
});
