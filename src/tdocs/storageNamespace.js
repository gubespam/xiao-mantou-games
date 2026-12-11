export const DEFAULT_USER = "Default User";
export const USERS_STORAGE_KEY = "tdocs-users";
export const CURRENT_USER_STORAGE_KEY = "tdocs-current-user";
export const USER_REGISTRY_INITIALIZED_KEY = "tdocs-user-registry-initialized-v1";
export const USER_STORAGE_MIGRATION_KEY = "tdocs-user-storage-migrated-v1";

export const TDocsStorageSuffixes = Object.freeze({
  files: "files",
  trashCans: "trash-cans",
  smartFolders: "smart-folders",
  macros: "macros",
  trashCanAutomation: "trash-cans-automation",
  dismissedFeatures: "dismissed-features",
  tabPreferences: "tab-preferences",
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

function writeUsers(storage, users) {
  storage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

function isValidUsername(username) {
  return typeof username === "string" && username.trim() === username && username.length > 0;
}

function storageHasUser(users, username) {
  return users.some((user) => user.toLocaleLowerCase() === username.toLocaleLowerCase());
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
    if (
      Array.isArray(users) &&
      users.length > 0 &&
      users.every(isValidUsername) &&
      new Set(users.map((user) => user.toLocaleLowerCase())).size === users.length
    ) {
      if (users.includes(DEFAULT_USER)) {
        storage.setItem(USER_REGISTRY_INITIALIZED_KEY, "complete");
        return users;
      }
      if (storage.getItem(USER_REGISTRY_INITIALIZED_KEY) === "complete") {
        return users;
      }

      const usersWithDefault = [DEFAULT_USER, ...users];
      writeUsers(storage, usersWithDefault);
      storage.setItem(USER_REGISTRY_INITIALIZED_KEY, "complete");
      return usersWithDefault;
    }
  } catch {
    // Replace an invalid registry with the initial user.
  }

  const users = [DEFAULT_USER];
  writeUsers(storage, users);
  storage.setItem(USER_REGISTRY_INITIALIZED_KEY, "complete");
  return users;
}

export function loadCurrentUserFromStorage(storage, users = loadUsersFromStorage(storage)) {
  if (!storage) {
    return DEFAULT_USER;
  }

  const currentUser = storage.getItem(CURRENT_USER_STORAGE_KEY);
  if (users.includes(currentUser)) {
    return currentUser;
  }

  const fallbackUser = users.includes(DEFAULT_USER)
    ? DEFAULT_USER
    : [...users].sort((a, b) => a.localeCompare(b))[0] ?? DEFAULT_USER;
  storage.setItem(CURRENT_USER_STORAGE_KEY, fallbackUser);
  return fallbackUser;
}

export function setCurrentUserInStorage(storage, username) {
  if (!storage || !loadUsersFromStorage(storage).includes(username)) {
    return false;
  }

  storage.setItem(CURRENT_USER_STORAGE_KEY, username);
  return true;
}

export function addUserToStorage(storage, username) {
  if (!storage || !isValidUsername(username)) {
    return { success: false, reason: "invalid-username" };
  }

  const users = loadUsersFromStorage(storage);
  if (storageHasUser(users, username)) {
    return { success: false, reason: "duplicate-username" };
  }

  const nextUsers = [...users, username];
  writeUsers(storage, nextUsers);
  return { success: true, users: nextUsers };
}

export function renameUserInStorage(storage, oldUsername, newUsername) {
  if (!storage || !isValidUsername(newUsername)) {
    return { success: false, reason: "invalid-username" };
  }

  const users = loadUsersFromStorage(storage);
  if (!users.includes(oldUsername)) {
    return { success: false, reason: "user-not-found" };
  }
  if (oldUsername === newUsername) {
    return { success: true, users, currentUser: loadCurrentUserFromStorage(storage, users) };
  }
  if (storageHasUser(users, newUsername)) {
    return { success: false, reason: "duplicate-username" };
  }

  const currentUser = loadCurrentUserFromStorage(storage, users);
  const moves = Object.values(TDocsStorageSuffixes)
    .map((suffix) => [
      getUserStorageKey(oldUsername, suffix),
      getUserStorageKey(newUsername, suffix),
    ])
    .filter(([sourceKey]) => storage.getItem(sourceKey) !== null);
  if (moves.some(([, destinationKey]) => storage.getItem(destinationKey) !== null)) {
    return { success: false, reason: "storage-conflict" };
  }

  for (const [sourceKey, destinationKey] of moves) {
    storage.setItem(destinationKey, storage.getItem(sourceKey));
  }
  for (const [sourceKey] of moves) {
    storage.removeItem(sourceKey);
  }

  const nextUsers = users.map((user) => user === oldUsername ? newUsername : user);
  writeUsers(storage, nextUsers);
  const nextCurrentUser = currentUser === oldUsername ? newUsername : currentUser;
  storage.setItem(CURRENT_USER_STORAGE_KEY, nextCurrentUser);
  return { success: true, users: nextUsers, currentUser: nextCurrentUser };
}

export function deleteUserFromStorage(storage, username) {
  if (!storage) {
    return { success: false, reason: "storage-unavailable" };
  }

  const users = loadUsersFromStorage(storage);
  if (!users.includes(username)) {
    return { success: false, reason: "user-not-found" };
  }
  if (users.length === 1) {
    return { success: false, reason: "last-user" };
  }

  const currentUser = loadCurrentUserFromStorage(storage, users);
  for (const suffix of Object.values(TDocsStorageSuffixes)) {
    storage.removeItem(getUserStorageKey(username, suffix));
  }

  const nextUsers = users.filter((user) => user !== username);
  const nextCurrentUser = currentUser === username
    ? [...nextUsers].sort((a, b) => a.localeCompare(b))[0]
    : currentUser;
  writeUsers(storage, nextUsers);
  storage.setItem(CURRENT_USER_STORAGE_KEY, nextCurrentUser);
  return { success: true, users: nextUsers, currentUser: nextCurrentUser };
}

export function initializeTDocsStorage(storage) {
  if (!storage) {
    return [DEFAULT_USER];
  }

  const users = loadUsersFromStorage(storage);
  loadCurrentUserFromStorage(storage, users);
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
