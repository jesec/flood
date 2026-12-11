/**
 * @file delugeLabel.ts
 * @date 07/12/2026
 * @brief Shared normalisation and validation for native Deluge labels.
 */

/**
 * Validate and normalise Flood tags to a single Deluge label.
 *
 * @param tags Requested Flood tags.
 * @return The normalised label, or null if the input is not one valid name.
 */
export const normalizeDelugeLabel = (tags: string[]): string | null => {
  if (tags.length !== 1) {
    return null;
  }

  const label = tags[0].toLowerCase();
  return label.length > 0 && !/[^a-z0-9_.-]/.test(label) ? label : null;
};
