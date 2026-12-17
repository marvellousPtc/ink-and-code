import assert from 'node:assert/strict';
import test from 'node:test';
import { parse } from 'postcss';
import { bookStyles, inlineStyles } from '../lib/epub-styles';

const scope = 'epub-sheet-7';
const root = ':is(.epub-page-content,.epub-measure-container) .epub-sheet-7';

test('EPUB rules match the same chapter in the page and the measurement view', () => {
  const css = bookStyles(`
    html body { margin:6%; width:12cm; font-family:"宋体", serif; line-height:1.85 }
    body.cover > h1, #part p.author { text-align:center; font-size:1.6em; letter-spacing:.1em }
    .poem {white-space:pre-wrap; text-indent:-1em; margin:1em 2em; color:rgb(49, 32, 8)}
  `, scope);
  const rules = new Map<string, Record<string, string>>();
  parse(css).walkRules((rule) => {
    const declarations: Record<string, string> = {};
    rule.walkDecls((d) => { declarations[d.prop] = d.value; });
    for (const selector of rule.selectors) rules.set(selector, declarations);
  });
  assert.deepEqual(rules.get(root), { 'font-family': '"宋体", serif', 'line-height': '1.85' });
  for (const selector of ['.epub-c-cover > h1', ' .epub-i-part p.epub-c-author']) {
    assert.deepEqual(rules.get(root + selector), {
      'text-align': 'center', 'font-size': '1.6em', 'letter-spacing': '.1em',
    });
  }
  assert.deepEqual(rules.get(root + ' .epub-c-poem'), {
    'white-space': 'pre-wrap', 'text-indent': '-1em', margin: '1em 2em', color: 'rgb(49, 32, 8)',
  });
});

test('only scoped static typography reaches the reader style element', () => {
  const css = bookStyles(`
    @import "external.css";
    @font-face {font-family:download; src:url(font.woff)}
    @media screen {html {background:red}}
    p.a, body ~ .toolbar, :root, body:has(input), a[href], body + div {
      background: url(external); color:var(--hidden); position:fixed; z-index:9;
      font-family:"</style><script>bad()</script>"; text-align:center!important
    }
  `, scope);
  assert.equal(css, root + ' p.epub-c-a{text-align:center}');
  assert.equal(bookStyles('p{color: red}', 'a,body'), '');
  assert.equal(bookStyles('p{unclosed', scope), '');
});

test('Calibre classes on the chapter root retain typography without changing page margins', () => {
  const css = bookStyles('.calibre{margin:6%;font-size:1.1em}.calibre p{text-indent:2em}', scope);
  const selectors = new Map<string, string>();
  parse(css).walkRules((rule) => {
    for (const selector of rule.selectors) selectors.set(selector, rule.nodes.map(String).join(';'));
  });
  assert.equal(selectors.get(root + '.epub-c-calibre'), 'font-size:1.1em');
  assert.equal(selectors.get(root + ' .epub-c-calibre'), 'margin:6%;font-size:1.1em');
  assert.equal(selectors.get(root + '.epub-c-calibre p'), 'text-indent:2em');
});

test('inline formatting uses the same value and resource limits as linked styles', () => {
  assert.equal(inlineStyles('font-weight:700;color:#996622; font-style:italic; padding:2% 4%'),
    'font-weight:700;color:#996622;font-style:italic;padding:2% 4%');
  assert.equal(inlineStyles('font-size:1e20px; line-height:30000; margin-left:9999999em; position:absolute'), '');
  assert.equal(inlineStyles(String.raw`background:u\72l(bad);font-family:"</style>"; text-indent:expression(bad)`), '');
  assert.equal(inlineStyles('width:100vw;margin:20px;text-align:right', true), 'text-align:right');
});
