export const DEFAULT_USER = "Default User";
export const USERS_STORAGE_KEY = "tdocs-users";
export const USER_STORAGE_MIGRATION_KEY = "tdocs-user-storage-migrated-v1";

export const TDocsStorageSuffixes = Object.freeze({
  files: "files",
  trashCans: "trash-cans",
  smartFolders: "smart-folders",
  macros: "macros",
  trashCanAutomation: "trash-cans-automation",
});

export const LEGACY_TDOCS_STORAGE_KEYS = Object.freeze({
  [TDocsStorageSuffixes.files]: "xmg-tdocs-files",
  [TDocsStorageSuffixes.trashCans]: "tdocs-trash-cans",
  [TDocsStorageSuffixes.smartFolders]: "tdocs-smart-folders",
  [TDocsStorageSuffixes.macros]: "tdocs-macros",
  [TDocsStorageSuffixes.trashCanAutomation]: "tdocs-trash-cans-automation",
});

export function getUserStorageKey(username, suffix) {
  return `todcs-u-${username}-${suffix}`;
}

export function getDefaultUserStorageKey(suffix) {
  return getUserStorageKey(DEFAULT_USER, suffix);
}

export function loadUsersFromStorage(storage) {
  if (!storage) {
    return [DEFAULT_USER];
  }

  const rawUsers = storage.getItem(USERS_STORAGE_KEY);
  if (rawUsers === null) {
    const users = [DEFAULT_USER];
    storage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
    return users;
  }

  try {
    const users = JSON.parse(rawUsers);
    if (Array.isArray(users) && users.every((user) => typeof user === "string")) {
      if (users.includes(DEFAULT_USER)) {
        return users;
      }

      const usersWithDefault = [DEFAULT_USER, ...users];
      storage.setItem(USERS_STORAGE_KEY, JSON.stringify(usersWithDefault));
      return usersWithDefault;
    }
  } catch {
    // Replace an invalid registry with the initial user.
  }

  const users = [DEFAULT_USER];
  storage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  return users;
}

export function initializeTDocsStorage(storage) {
  if (!storage) {
    return [DEFAULT_USER];
  }

  const users = loadUsersFromStorage(storage);
  if (storage.getItem(USER_STORAGE_MIGRATION_KEY) !== "complete") {
    for (const [suffix, legacyKey] of Object.entries(LEGACY_TDOCS_STORAGE_KEYS)) {
      const scopedKey = getDefaultUserStorageKey(suffix);
      const legacyValue = storage.getItem(legacyKey);
      if (storage.getItem(scopedKey) === null && legacyValue !== null) {
        storage.setItem(scopedKey, legacyValue);
      }
    }

    storage.setItem(USER_STORAGE_MIGRATION_KEY, "complete");
  }

  return users;
}
