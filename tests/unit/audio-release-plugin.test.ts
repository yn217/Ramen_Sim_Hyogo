import { describe, expect, it } from "vitest";
import { isAudioReleaseEligible } from "../../tools/assets/audio-release-plugin.mjs";

const readyAsset = {
  id: "BGM001",
  group: "audio",
  status: "approved",
  releaseAllowed: true,
  licenseStatus: "approved",
  deliverable: "assets/audio/bgm/bgm001.ogg",
};

describe("audio release gate", () => {
  it("requires approved status, explicit release permission, and approved rights", () => {
    expect(isAudioReleaseEligible(readyAsset)).toBe(true);
    expect(isAudioReleaseEligible({ ...readyAsset, status: "draft" })).toBe(false);
    expect(isAudioReleaseEligible({ ...readyAsset, releaseAllowed: false })).toBe(false);
    expect(isAudioReleaseEligible({ ...readyAsset, licenseStatus: "pending" })).toBe(false);
    expect(isAudioReleaseEligible({ ...readyAsset, placeholder: true })).toBe(false);
    expect(isAudioReleaseEligible({ ...readyAsset, group: "image" })).toBe(false);
  });
});
