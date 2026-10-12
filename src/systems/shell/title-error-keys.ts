/**
 * Maps title-menu / save error codes to localization keys so the UI never shows a raw code.
 * Every message is retry-oriented (cheerful, no blame). Unknown codes fall back to a generic, retryable text.
 */
export const TITLE_ERROR_FALLBACK_KEY = "title.error.generic";

const TITLE_ERROR_KEYS: Readonly<Record<string, string>> = {
  overwrite_confirmation_required: "title.error.overwrite_confirmation_required",
  save_slot_required: "title.error.save_slot_required",
  invalid_request_id: TITLE_ERROR_FALLBACK_KEY,
  request_id_conflict: TITLE_ERROR_FALLBACK_KEY,
  save_storage_unavailable: "title.error.save_storage_unavailable",
  save_storage_read_failed: "title.error.save_storage_unavailable",
  storage_unavailable: "title.error.save_storage_unavailable",
  save_slots_unavailable: "title.error.save_storage_unavailable",
  save_storage_write_failed: "title.error.save_storage_write_failed",
  save_json_invalid: "title.error.save_unreadable",
  invalid_save_record: "title.error.save_unreadable",
  save_not_found: "title.error.save_not_found",
  save_schema_version_mismatch: "title.error.save_version_mismatch",
  unsupported_target_schema_version: "title.error.save_version_mismatch",
};

/** All keys this module can return; the locale test checks each one exists in ja and en. */
export const TITLE_ERROR_LOCALE_KEYS: readonly string[] = [...new Set([TITLE_ERROR_FALLBACK_KEY, ...Object.values(TITLE_ERROR_KEYS)])];

export function titleErrorKey(errorCode: string | undefined): string {
  if (errorCode === undefined) return TITLE_ERROR_FALLBACK_KEY;
  return Object.prototype.hasOwnProperty.call(TITLE_ERROR_KEYS, errorCode) ? TITLE_ERROR_KEYS[errorCode]! : TITLE_ERROR_FALLBACK_KEY;
}
