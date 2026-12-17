import { parse, type ChildNode } from 'postcss';

// Rebuild rules from static, allowlisted tokens. Both the measuring element
// and the reader embed these strings in a <style> in the application document.
const typography = new Set([
  'font-style', 'font-weight', 'font-variant', 'text-align', 'text-decoration', 'text-transform',
  'vertical-align', 'white-space', 'word-break', 'overflow-wrap', 'list-style-type', 'list-style-position',
  'font-size', 'line-height', 'letter-spacing', 'word-spacing', 'text-indent',
]);
const box = /^(?:margin|padding|border)(?:-(?:top|bottom|left|right))?(?:-(?:width|color|style))?$/;
const color = /^(?:#[\da-f]{3,8}|[a-z]+|(?:rgba?|hsla?)\([\d\s%.,/+\-]+\))$/i;

function safeToken(token: string, property: string) {
  if (/^[a-z-]+$/i.test(token) || /^#[\da-f]{3,8}$/i.test(token)) return true;
  if (property === 'font-weight') return /^\d{1,3}$|^1000$/.test(token);
  const length = /^(-?\d*\.?\d+)(px|pt|em|rem|ex|ch|%)?$/i.exec(token);
  if (!length) return false;
  // Unbounded dimensions can make the pagination engine allocate millions of pages.
  const units = length[2]?.toLowerCase();
  const limit = units === '%' ? 300 : units === 'px' || units === 'pt' ? 128 : units ? 12 : 4;
  return Math.abs(Number(length[1])) <= limit;
}

function allowed(property: string, value: string, body: boolean) {
  if (!value || value.length > 256) return false;
  if (property === 'font-family') {
    return value.split(',').every((name) =>
      /^(["']?)[\p{L}\p{N}_ -]+\1$/u.test(name.trim()),
    );
  }
  if (['color', 'background', 'background-color'].includes(property)) return color.test(value);
  if (!typography.has(property) && (body || !box.test(property))) return false;
  return value.split(/\s+/).every((token) => safeToken(token, property));
}

function declarations(nodes: ChildNode[], body: boolean) {
  const result: string[] = [];
  for (const node of nodes) {
    if (node.type !== 'decl') continue;
    const property = node.prop.toLowerCase();
    const value = node.value.trim();
    if (allowed(property, value, body)) result.push(`${property}:${value}`);
  }
  return result.join(';');
}

export function inlineStyles(css: string, body = false): string {
  if (!css.trim()) return '';
  try {
    return declarations(parse(css).nodes, body);
  } catch {
    return '';
  }
}

export function bookStyles(css: string, scope: string): string {
  if (!css.trim() || !/^[a-zA-Z_][\w-]*$/.test(scope)) return '';
  const root = `:is(.epub-page-content,.epub-measure-container) .${scope}`;
  const output: string[] = [];
  try {
    for (const rule of parse(css).nodes) {
      if (rule.type !== 'rule') continue;
      const body: string[] = [], content: string[] = [];
      for (const raw of rule.selectors) {
        // Descendant and child combinators stay inside the chapter. Remap
        // book identifiers to match the namespaced classes on imported HTML.
        if (raw.length > 256 || !/^[\p{L}\p{N}_.#*>\s-]+$/u.test(raw)) continue;
        const selector = raw.trim()
          .replace(/^html(?:\s*>\s*|\s+)(?=body\b)/i, '')
          .replace(/([.#])([\p{L}\p{N}_-]+)/gu, (_, prefix, name) =>
            `.epub-${prefix === '.' ? 'c' : 'i'}-${name}`);
        const suffix = selector.replace(/^(?:body|html)(?=[.#>\s]|$)/i, '');
        if (suffix === selector) {
          content.push(root + ' ' + selector);
          // A class or ID can also be on the original <body> itself.
          if (!selector.startsWith('.')) continue;
        }
        (/[\s>]/.test(suffix) ? content : body).push(root + suffix);
      }
      for (const selectors of [body, content]) {
        if (!selectors.length) continue;
        const values = declarations(rule.nodes, selectors === body);
        if (values) output.push(`${selectors.join(',')}{${values}}`);
      }
    }
    return output.join('\n');
  } catch {
    return '';
  }
}
