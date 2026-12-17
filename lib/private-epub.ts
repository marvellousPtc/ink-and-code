import { posix } from 'node:path';
import { imageSize } from 'image-size';
import { parse, type DefaultTreeAdapterTypes as Tree } from 'parse5';
import { bookStyles, inlineStyles } from './epub-styles';
import { MAX_FILE_BYTES, ReferenceError, htmlToText, readEpub, validateExtractedText } from './reference-tracking/extract';

// Chapter HTML goes into both the reader and its offscreen measurement element.
// Rebuild the typography only. Never pass arbitrary attributes, URLs or CSS through.
const tags = new Set((
  'article aside section header footer div p h1 h2 h3 h4 h5 h6 hr br blockquote pre code ' +
  'ol ul li dl dt dd table caption thead tbody tfoot tr th td figure figcaption img ' +
  'span i b em strong small sub sup u s del ins abbr cite q ruby rt rp bdi bdo a'
).split(' '));
const discard = new Set(['script', 'style', 'object', 'iframe', 'embed', 'template', 'noscript', 'title', 'audio', 'video', 'form']);
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const attr = (el: Tree.Element, name: string) => el.attrs.find((a) => a.name === name)?.value || '';
const identifier = /^[\p{L}\p{N}_-]{1,128}$/u;

function attributes(el: Tree.Element, scopes: string[] = []) {
  const classes = attr(el, 'class').split(/\s+/).filter((s) => identifier.test(s)).map((s) => 'epub-c-' + s);
  const id = attr(el, 'id');
  if (identifier.test(id)) classes.push('epub-i-' + id);
  classes.push(...scopes);
  const align = attr(el, 'align');
  const style = inlineStyles((/^(left|center|right|justify)$/.test(align) ? 'text-align:' + align + ';' : '') +
    attr(el, 'style'), el.tagName === 'body');
  return (classes.length ? ' class="' + classes.join(' ') + '"' : '') + (style ? ' style="' + escape(style) + '"' : '');
}

function localPath(chapter: string, src: string) {
  if (!src || /^(?:[a-z]+:|\/|#)/i.test(src)) return '';
  try {
    const path = posix.join(posix.dirname(chapter), decodeURIComponent(src.split(/[?#]/)[0]));
    return path.startsWith('../') ? '' : path;
  } catch {
    return '';
  }
}

function parseBook(buffer: Buffer) {
  const { entries, sections } = readEpub(buffer, true);
  const chapters = [];
  const toc = [];
  const sheets = new Map<string, string>();
  const linkedSheets = new Map<string, string>();
  const styles: string[] = [];
  const plain: string[] = [];
  let totalCharacters = 0, imageBytes = 0, styleBytes = 0, outputBytes = 0;

  for (const section of sections) {
    const doc = parse(section.html);
    const scopes = new Set<string>();
    let title = '', heading = '';
    const asset = (href: string) => entries.get(localPath(section.path, href));

    function stylesheet(css: string) {
      if (!css || css.length > 256 * 1024) return;
      if (!sheets.has(css)) {
        const scope = 'epub-sheet-' + sheets.size;
        const rules = bookStyles(css, scope);
        styleBytes += Buffer.byteLength(rules);
        if (styleBytes > 1024 * 1024) throw new ReferenceError('EPUB 样式过多');
        styles.push(rules);
        sheets.set(css, scope);
      }
      scopes.add(sheets.get(css)!);
    }

    function image(el: Tree.Element) {
      const bytes = asset(attr(el, 'src') || attr(el, 'href'));
      if (!bytes) return '';
      imageBytes += bytes.length;
      if (imageBytes > 2 * MAX_FILE_BYTES) throw new ReferenceError('EPUB 插图过多');
      try {
        const { type, width, height } = imageSize(bytes);
        if (!type || !['jpg', 'png', 'webp', 'gif'].includes(type) || !width || !height || width * height > 25_000_000) return '';
        const mime = type === 'jpg' ? 'jpeg' : type;
        return '<img' + attributes(el) + ' alt="' + escape(attr(el, 'alt').slice(0, 240)) +
          '" width="' + width + '" height="' + height + '" src="data:image/' + mime + ';base64,' + bytes.toString('base64') + '">';
      } catch {
        return ''; // A missing or damaged illustration should not discard a readable book.
      }
    }

    function render(node: Tree.ChildNode, depth: number): string {
      if (depth > 80) throw new ReferenceError('EPUB 文档层级过深');
      if ('value' in node) return escape(node.value);
      if (!('tagName' in node)) return '';
      const tag = node.tagName;
      if (tag === 'style' || tag === 'title') {
        const raw = node.childNodes.map((c) => 'value' in c ? c.value : '').join('');
        if (tag === 'style') stylesheet(raw);
        else title ||= raw.trim().slice(0, 120);
        return '';
      }
      if (tag === 'link' && /\bstylesheet\b/i.test(attr(node, 'rel'))) {
        const path = localPath(section.path, attr(node, 'href'));
        const bytes = entries.get(path);
        if (bytes && /\.css$/i.test(path) && bytes.length <= 256 * 1024) {
          const css = linkedSheets.get(path) ?? bytes.toString('utf8');
          linkedSheets.set(path, css);
          stylesheet(css);
        }
        return '';
      }
      if (discard.has(tag)) return '';
      // SVG covers in EPUB often wrap a local raster image. Keep the image alone.
      if (tag === 'img' || tag === 'image') return image(node);
      const inner = node.childNodes.map((c) => render(c, depth + 1)).join('');
      if (tag === 'head') return '';
      if (tag === 'body') return '<div' + attributes(node, [...scopes]) + '>' + inner + '</div>';
      if (!tags.has(tag)) return inner;
      if (!heading && /^h[1-6]$/.test(tag)) heading = htmlToText(inner).slice(0, 120);
      const start = '<' + tag + attributes(node) + '>';
      return tag === 'br' || tag === 'hr' ? start : start + inner + '</' + tag + '>';
    }

    const html = doc.childNodes.map((node) => render(node, 0)).join('');
    const text = htmlToText(html);
    if (!text && !html.includes('<img ')) continue;
    outputBytes += Buffer.byteLength(html);
    if (outputBytes > 32 * 1024 * 1024) throw new ReferenceError('EPUB 排版内容超过限制');
    const chapterIndex: number = chapters.length;
    // Image-only covers still need a distinct coordinate for page and bookmark restoration.
    const charLength = Math.max(1, text.length);
    chapters.push({ chapterIndex, href: section.path, html, charLength, charOffset: totalCharacters });
    toc.push({ title: heading || title || (!text && !chapterIndex ? '封面' : '第 ' + (chapterIndex + 1) + ' 节'), offset: totalCharacters });
    totalCharacters += charLength;
    plain.push(text);
  }
  validateExtractedText(plain.join('\n'));
  return { chapters, styles: styles.join('\n'), totalCharacters, toc, fileSize: buffer.length };
}

export function parsePrivateEpub(buffer: Buffer) {
  try {
    return parseBook(buffer);
  } catch (error) {
    if (error instanceof ReferenceError) throw error;
    throw new ReferenceError('无法解析 EPUB，请检查文件是否完整或已加密');
  }
}
