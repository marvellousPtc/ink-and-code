import type { JSONContent } from '@tiptap/core';

function serialize(node: JSONContent, origin: string): string {
  const parts = node.content?.map((n) => serialize(n, origin)) ?? [];
  const inner = parts.join('');
  const attrs = node.attrs ?? {};
  switch (node.type) {
    case 'text': {
      let text = (node.text ?? '').replace(/([\\`*_[\]<>])/g, '\\$1');
      for (const mark of node.marks ?? []) {
        if (mark.type === 'bold') text = '**' + text + '**';
        if (mark.type === 'italic') text = '*' + text + '*';
        if (mark.type === 'strike') text = '~~' + text + '~~';
        if (mark.type === 'code') text = '`' + (node.text ?? '') + '`';
        if (mark.type === 'link') {
          const href = String(mark.attrs?.href ?? '');
          if (/^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(href))
            text =
              '[' +
              text +
              '](' +
              (href.startsWith('/') ? origin : '') +
              href.replaceAll(')', '%29').replaceAll(' ', '%20') +
              ')';
        }
      }
      return text;
    }
    case 'heading':
      return '#'.repeat(Math.min(6, Math.max(Number(attrs.level) || 1, 1))) + ' ' + inner + '\n\n';
    case 'paragraph':
      return inner + '\n\n';
    case 'blockquote':
      return (
        inner
          .trimEnd()
          .split('\n')
          .map((line) => '> ' + line)
          .join('\n') + '\n\n'
      );
    case 'hardBreak':
      return '  \n';
    case 'horizontalRule':
      return '---\n\n';
    case 'codeBlock':
      return (
        '```' + (attrs.language || '') + '\n' + (node.content ?? []).map((n) => n.text).join('') + '\n```\n\n'
      );
    case 'bulletList':
    case 'orderedList':
      return (
        parts
          .map(
            (p, i) =>
              (node.type === 'orderedList' ? Number(attrs.start || 1) + i + '. ' : '- ') +
              p.trim().replaceAll('\n', '\n  '),
          )
          .join('\n') + '\n\n'
      );
    case 'table':
      return (
        parts
          .map(
            (line, i) =>
              line + (i ? '' : '|' + (node.content?.[0]?.content || []).map(() => ' --- |').join('') + '\n'),
          )
          .join('') + '\n'
      );
    case 'tableRow':
      return (
        '| ' + parts.map((t) => t.trim().replaceAll('|', '\\|').replaceAll('\n', ' ')).join(' | ') + ' |\n'
      );
    case 'image':
    case 'resizableImage':
      return /^https?:\/\//.test(attrs.src) ? '![' + (attrs.alt || '') + '](' + attrs.src + ')\n\n' : '';
    default:
      return inner;
  }
}
export function draftMarkdown(title: string, content: string, origin: string) {
  let body = content;
  try {
    const doc = JSON.parse(content);
    if (doc.type === 'doc') body = serialize(doc, origin);
  } catch {
    /* Legacy Markdown remains readable. */
  }
  return '# ' + title + '\n\n' + body.trim() + '\n';
}
