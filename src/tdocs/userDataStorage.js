import {
  DEFAULT_USER,
  getUserStorageKey,
  TDocsStorageSuffixes,
} from "./storageNamespace.js";

function loadArray(storage, username, suffix) {
  try {
    const rawValue = storage?.getItem?.(
      getUserStorageKey(username, suffix),
    );
    if (!rawValue) {
      return [];
    }

    const parsedValue = JSON.parse(rawValue);
    return Array.isArray(parsedValue) ? parsedValue : [];
  } catch {
    return [];
  }
}

function saveArray(values, storage, username, suffix) {
  storage?.setItem?.(
  getUserStorageKey(username, suffix),
    JSON.stringify(values),
  );
}

export function loadTrashCansFromStorage(storage, username = DEFAULT_USER) {
  const trashCans = loadArray(
    storage,
    username,
    TDocsStorageSuffixes.trashCans,
  );
  return trashCans.length > 0 ? trashCans : [];
}

export function saveTrashCansToStorage(
  trashCans,
  storage,
  username = DEFAULT_USER,
) {
  saveArray(trashCans, storage, username, TDocsStorageSuffixes.trashCans);
}

export function loadSmartFoldersFromStorage(storage, username = DEFAULT_USER) {
  return loadArray(storage, username, TDocsStorageSuffixes.smartFolders);
}

export function saveSmartFoldersToStorage(
  smartFolders,
  storage,
  username = DEFAULT_USER,
) {
  saveArray(smartFolders, storage, username, TDocsStorageSuffixes.smartFolders);
}

export function loadMacrosFromStorage(storage, username = DEFAULT_USER) {
  return loadArray(storage, username, TDocsStorageSuffixes.macros);
}

export function saveMacrosToStorage(macros, storage, username = DEFAULT_USER) {
  saveArray(macros, storage, username, TDocsStorageSuffixes.macros);
}
