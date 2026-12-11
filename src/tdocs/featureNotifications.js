import { getUserStorageKey, TDocsStorageSuffixes } from "./storageNamespace.js";

export function loadDismissedFeatureKeys(storage, username) {
  if (!storage || typeof username !== "string") {
    return [];
  }

  try {
    const rawKeys = storage.getItem(
      getUserStorageKey(username, TDocsStorageSuffixes.dismissedFeatures),
    );
    if (rawKeys === null) {
      return [];
    }

    const keys = JSON.parse(rawKeys);
    return Array.isArray(keys)
      ? [...new Set(keys.filter((key) => typeof key === "string"))]
      : [];
  } catch {
    return [];
  }
}

export function saveDismissedFeatureKeys(storage, username, keys) {
  if (!storage || typeof username !== "string" || !Array.isArray(keys)) {
    return false;
  }

  const validKeys = [...new Set(keys.filter((key) => typeof key === "string"))];
  try {
    storage.setItem(
      getUserStorageKey(username, TDocsStorageSuffixes.dismissedFeatures),
      JSON.stringify(validKeys),
    );
    return true;
  } catch {
    return false;
  }
}

export function initializeDismissedFeatureKeys(storage, username, catalogue) {
  const featureKeys = getVisibleFeatures(catalogue, []).map((feature) => feature.key);
  return saveDismissedFeatureKeys(storage, username, featureKeys);
}

export function getVisibleFeatures(catalogue, dismissedKeys) {
  const dismissed = new Set(
    Array.isArray(dismissedKeys)
      ? dismissedKeys.filter((key) => typeof key === "string")
      : [],
  );
  if (!Array.isArray(catalogue)) {
    return [];
  }

  return catalogue.filter((feature) => (
    feature !== null
    && typeof feature === "object"
    && typeof feature.key === "string"
    && feature.key.length > 0
    && typeof feature.name === "string"
    && feature.name.length > 0
    && !dismissed.has(feature.key)
  ));
}
