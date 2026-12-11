import { getUserStorageKey, TDocsStorageSuffixes } from "./storageNamespace.js";

function getTabIdCollections(canonicalTabs, availableTabs) {
  const canonicalIds = canonicalTabs
    .map((tab) => typeof tab === "string" ? tab : tab?.id)
    .filter((id) => typeof id === "string");
  const canonicalSet = new Set(canonicalIds);
  const availableIds = availableTabs
    .map((tab) => typeof tab === "string" ? tab : tab?.id)
    .filter((id) => typeof id === "string" && canonicalSet.has(id));
  const availableSet = new Set(availableIds);

  return { canonicalIds, canonicalSet, availableIds, availableSet };
}

export function normalizeTabPreferences(storedPreferences, canonicalTabs, availableTabs) {
  const { canonicalIds, canonicalSet, availableIds, availableSet } =
    getTabIdCollections(canonicalTabs, availableTabs);

  let storedOrder = [];
  let storedDefault = null;
  if (storedPreferences && typeof storedPreferences === "object") {
    if (Array.isArray(storedPreferences.order)) {
      storedOrder = storedPreferences.order;
    }
    if (typeof storedPreferences.defaultTab === "string") {
      storedDefault = storedPreferences.defaultTab;
    }
  }

  const order = [];
  for (const id of storedOrder) {
    if (typeof id === "string" && canonicalSet.has(id) && !order.includes(id)) {
      order.push(id);
    }
  }
  for (const id of canonicalIds) {
    if (!order.includes(id)) {
      order.push(id);
    }
  }

  const defaultTab = availableSet.has(storedDefault)
    ? storedDefault
    : availableIds[0] ?? canonicalIds[0] ?? null;

  return { order, defaultTab };
}

export function loadTabPreferences(storage, username, canonicalTabs, availableTabs) {
  let stored = null;
  try {
    const raw = storage?.getItem?.(
      getUserStorageKey(username, TDocsStorageSuffixes.tabPreferences),
    );
    stored = raw ? JSON.parse(raw) : null;
  } catch {
    stored = null;
  }
  const normalized = normalizeTabPreferences(stored, canonicalTabs, availableTabs);
  try {
    storage?.setItem?.(
      getUserStorageKey(username, TDocsStorageSuffixes.tabPreferences),
      JSON.stringify(normalized),
    );
  } catch {
    // Keep the in-memory fallback even if storage cannot be written.
  }
  return normalized;
}

export function saveTabPreferences(storage, username, preferences) {
  try {
    storage?.setItem?.(
      getUserStorageKey(username, TDocsStorageSuffixes.tabPreferences),
      JSON.stringify(preferences),
    );
    return true;
  } catch {
    return false;
  }
}

export function resolveActiveTab(requestedTab, preferences, canonicalTabs, availableTabs) {
  const { canonicalIds, availableIds, availableSet } =
    getTabIdCollections(canonicalTabs, availableTabs);

  if (typeof requestedTab === "string" && availableSet.has(requestedTab)) {
    return requestedTab;
  }
  if (availableSet.has(preferences?.defaultTab)) {
    return preferences.defaultTab;
  }
  return availableIds[0] ?? canonicalIds[0] ?? null;
}
