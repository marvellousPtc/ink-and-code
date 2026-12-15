export function downloadMarkdown(title: string, markdown: string) {
  downloadFile(title, markdown, 'md', 'text/markdown');
}

export function downloadFile(title: string, text: string, extension: 'md' | 'json', type: string) {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download =
    (title
      .trim()
      .replace(/[\\/:*?"<>|]/g, '-')
      .slice(0, 128) || 'Ink-Code') +
    '.' +
    extension;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
