export type SlotGridArrowKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";

/** Returns the next focused slot for a fixed-column grid; edge moves stay in place. */
export function getSlotGridDestination(
  index: number,
  key: string,
  slotCount = 12,
  columnCount = 6,
): number | null {
  if (!Number.isInteger(slotCount) || slotCount < 1 || !Number.isInteger(columnCount) || columnCount < 1) {
    throw new RangeError("invalid_slot_grid_dimensions");
  }
  if (!Number.isInteger(index) || index < 0 || index >= slotCount) return null;
  if (key === "ArrowLeft") return index % columnCount > 0 ? index - 1 : index;
  if (key === "ArrowRight") return index < slotCount - 1 && index % columnCount < columnCount - 1 ? index + 1 : index;
  if (key === "ArrowUp") return index >= columnCount ? index - columnCount : index;
  if (key === "ArrowDown") return index + columnCount < slotCount ? index + columnCount : index;
  return null;
}
