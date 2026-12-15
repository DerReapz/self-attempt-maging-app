// Stable per-character edition identity helpers.
//
// The current in-app sheet's exact published Mage: The Ascension rules edition
// has not been confirmed. This reserved ID deliberately records that
// uncertainty; it must not be presented as a specific published edition.
export const UNCONFIRMED_EDITION_ID = 'mage-ascension-unconfirmed';

// Edition IDs are permanent machine identifiers, not display names.
// Keep them lowercase kebab-case; the edition registry owns labels and rules.
export const isValidEditionId = (value) =>
  typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

export const resolveEditionId = (value) =>
  isValidEditionId(value) ? value : UNCONFIRMED_EDITION_ID;
