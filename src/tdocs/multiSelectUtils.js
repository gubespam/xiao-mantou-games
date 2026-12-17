export function toggleSelection(selectedKeys, key) {
  const nextKeys = new Set(selectedKeys);
  if (nextKeys.has(key)) {
    nextKeys.delete(key);
  } else {
    nextKeys.add(key);
  }
  return nextKeys;
}

export function getFileSelectionKind(items) {
  if (items.length === 0) {
    return "none";
  }
  if (items.every((item) => item.type === "file")) {
    return "files";
  }
  if (items.every((item) => item.type === "dir")) {
    return "folders";
  }
  return "mixed";
}

export function selectedTrashCansAreNonEmpty(trashCans, selectedIds) {
  return trashCans.some(
    (trashCan) =>
      selectedIds.has(trashCan.id) && (trashCan.items ?? []).length > 0,
  );
}
