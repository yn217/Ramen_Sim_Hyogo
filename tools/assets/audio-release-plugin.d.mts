export interface AudioReleaseAsset {
  readonly group: string;
  readonly status: string;
  readonly releaseAllowed?: boolean;
  readonly licenseStatus?: string;
  readonly placeholder?: boolean;
}

export function isAudioReleaseEligible(asset: AudioReleaseAsset): boolean;
export function audioReleasePlugin(repositoryRoot?: string): {
  name: string;
  generateBundle(this: { error(message: string): never; emitFile(file: { type: "asset"; fileName: string; source: Uint8Array }): void }): Promise<void>;
};
