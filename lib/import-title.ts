export const emptyFileTitle = { value: '', edited: false };

export function editFileTitle(value: string) {
  return { value, edited: !!value.trim() };
}

export function titleForFile(current: typeof emptyFileTitle, filename = '') {
  if (current.edited) return current;
  return { value: filename.replace(/\.[^.]+$/, '').slice(0, 120), edited: false };
}

const referenceTypes = ['.txt', '.md', '.markdown', '.html', '.htm', '.epub'];
const personalTypes = [...referenceTypes, '.pdf'];

export function acceptedImportTypes(personal: boolean): string {
  return (personal ? personalTypes : referenceTypes).join(',');
}

export function importFileError(files: ArrayLike<Pick<File, 'name' | 'size'>>, personal: boolean): string {
  if (!files.length) return '请选择或拖入一个文件';
  if (files.length > 1) return '每次只能导入一个文件';
  const file = files[0];
  if (!file.size) return '文件为空，请选择有内容的文件';
  if (file.size > 8 * 1024 * 1024) return '文件超过 8 MB，请选择更小的文件';
  const types = personal ? personalTypes : referenceTypes;
  const name = file.name.toLowerCase();
  if (!types.some((ext) => name.endsWith(ext))) return '不支持此文件格式，请重新选择';
  return '';
}
