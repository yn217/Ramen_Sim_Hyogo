import type { IngredientId } from "../cooking/domain.js";
import type { IngredientOffer } from "../ingredients/inventory.js";

/** Validates already-loaded vendor offer records without supplying balance values. */
export function loadVendorOffers(source: unknown, knownIngredientIds: ReadonlySet<string>): Record<string, IngredientOffer> {
  if (!Array.isArray(source)) throw new Error("invalid_vendor_offers");
  const offers: Record<string, IngredientOffer> = {};
  for (const [index, value] of source.entries()) {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`invalid_vendor_offer:${index}`);
    const item = value as Record<string, unknown>;
    if (typeof item.id !== "string" || !item.id.trim() || item.id.trim() !== item.id || item.id === "__proto__" || Object.hasOwn(offers, item.id) ||
      typeof item.vendorId !== "string" || !item.vendorId.trim() || item.vendorId.trim() !== item.vendorId ||
      typeof item.ingredientId !== "string" || item.ingredientId === "__proto__" || !knownIngredientIds.has(item.ingredientId) ||
      !Number.isSafeInteger(item.unitPrice) || (item.unitPrice as number) < 0 ||
      (item.stock !== undefined && item.stock !== null && (!Number.isSafeInteger(item.stock) || (item.stock as number) < 0)) ||
      (item.available !== undefined && typeof item.available !== "boolean") ||
      (item.requiresUnlock !== undefined && typeof item.requiresUnlock !== "boolean") ||
      (item.reasonKey !== undefined && (typeof item.reasonKey !== "string" || !item.reasonKey.trim()))) {
      throw new Error(`invalid_vendor_offer:${index}`);
    }
    offers[item.id] = {
      id: item.id,
      vendorId: item.vendorId,
      ingredientId: item.ingredientId as IngredientId,
      unitPrice: item.unitPrice as number,
      ...(item.stock !== undefined ? { stock: item.stock as number | null } : {}),
      ...(item.available !== undefined ? { available: item.available as boolean } : {}),
      ...(item.requiresUnlock !== undefined ? { requiresUnlock: item.requiresUnlock as boolean } : {}),
      ...(item.reasonKey !== undefined ? { reasonKey: item.reasonKey as string } : {}),
    };
  }
  return offers;
}
