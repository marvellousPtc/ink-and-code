export const emptyFileTitle = { value: '', edited: false };

export function editFileTitle(value: string) {
  return { value, edited: !!value.trim() };
}

export function titleForFile(current: typeof emptyFileTitle, filename = '') {
  if (current.edited) return current;
  return { value: filename.replace(/\.[^.]+$/, '').slice(0, 120), edited: false };
}
