import {
  createDirectoryNode,
  createMacroNode,
  saveTreeToStorage,
} from "../files/fileSystemService.js";
import { getUserStorageKey, TDocsStorageSuffixes } from "../storageNamespace.js";

function getUniqueName(name, existingNames) {
  const baseName = String(name || "Untitled macro").trim() || "Untitled macro";
  if (!existingNames.has(baseName.toLowerCase())) return baseName;

  let suffix = 2;
  while (existingNames.has(`${baseName} (${suffix})`.toLowerCase())) {
    suffix += 1;
  }
  return `${baseName} (${suffix})`;
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

function getMacroIds(tree) {
  const ids = new Set();

  function visit(directory) {
    for (const child of directory.children ?? []) {
      if (child.type === "dir") {
        visit(child);
      } else if (child.type === "macro") {
        try {
          const id = JSON.parse(child.content).id;
          if (id) ids.add(id);
        } catch {
          continue;
        }
      }
    }
  }

  visit(tree);
  return ids;
}

export function migrateLegacyMacros(tree, storage, username) {
  const legacyKey = getUserStorageKey(username, TDocsStorageSuffixes.macros);
  let raw;
  try {
    raw = storage?.getItem(legacyKey);
  } catch (error) {
    return { tree, error: `Could not read legacy macros: ${getErrorMessage(error)}` };
  }

  if (raw == null) return { tree, error: "" };

  let macros;
  try {
    macros = JSON.parse(raw);
    if (
      !Array.isArray(macros)
      || !macros.every(
        (macro) => macro && typeof macro === "object" && !Array.isArray(macro) && macro.id,
      )
    ) {
      throw new Error("Legacy macro data contains an invalid macro.");
    }
  } catch (error) {
    return { tree, error: `Could not migrate legacy macros: ${getErrorMessage(error)}` };
  }

  if (macros.length === 0) {
    try {
      storage.removeItem(legacyKey);
      return { tree, error: "" };
    } catch (error) {
      return {
        tree,
        error: `Could not clear empty legacy macro storage: ${getErrorMessage(error)}`,
      };
    }
  }

  const nextTree = JSON.parse(JSON.stringify(tree));
  let macrosDirectory = nextTree.children.find(
    (item) => item.name?.toLowerCase() === "macros",
  );
  if (macrosDirectory && macrosDirectory.type !== "dir") {
    return {
      tree,
      error: 'Could not migrate legacy macros because a non-folder item already uses "/macros".',
    };
  }
  if (!macrosDirectory) {
    macrosDirectory = createDirectoryNode("macros");
    nextTree.children.push(macrosDirectory);
  }
  macrosDirectory.children ??= [];

  let changed = !tree.children.some((item) => item.name?.toLowerCase() === "macros");
  const migratedIds = getMacroIds(nextTree);
  const existingNames = new Set(
    macrosDirectory.children.map((item) => item.name.toLowerCase()),
  );

  for (const legacyMacro of macros) {
    if (migratedIds.has(legacyMacro.id)) continue;

    const name = getUniqueName(legacyMacro.name, existingNames);
    const macro = { ...legacyMacro, name };
    macrosDirectory.children.push(createMacroNode(macro, name));
    existingNames.add(name.toLowerCase());
    migratedIds.add(legacyMacro.id);
    changed = true;
  }

  try {
    if (changed) saveTreeToStorage(nextTree, storage, username);
  } catch (error) {
    return {
      tree,
      error: `Could not write migrated macros. The original data was kept: ${getErrorMessage(error)}`,
    };
  }

  try {
    storage.removeItem(legacyKey);
  } catch (error) {
    return {
      tree: nextTree,
      error: `Macros were migrated, but legacy storage could not be cleared: ${getErrorMessage(error)}`,
    };
  }

  return { tree: nextTree, error: "" };
}
