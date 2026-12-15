import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import JSZip from 'jszip';
import PDFDocument from 'pdfkit';
import { bindings, type Collection } from './types';
import { escapeXml as esc } from './store';

export async function epub(volume: Collection) {
  const zip = new JSZip();
  const palette = bindings[volume.binding];
  const { title, author, description, chapters } = volume;
  const xml = '<?xml version="1.0" encoding="UTF-8"?>';
  const doc = (name: string, body: string) =>
    xml +
    '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-CN" lang="zh-CN"><head><title>' +
    esc(name) +
    '</title><link rel="stylesheet" type="text/css" href="book.css"/></head><body>' +
    body +
    '</body></html>';
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file(
    'META-INF/container.xml',
    xml +
      '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  zip.file(
    'OPS/book.css',
    'body{font-family:serif;line-height:1.85;margin:6%;overflow-wrap:anywhere}h1{font-size:1.65em;line-height:1.45;margin-top:1.4em}p{white-space:pre-wrap}a{color:inherit}li{margin:.75em 0}.cover{background:' +
      palette.ink +
      ';color:' +
      palette.foil +
      ';padding:12% 8%;text-align:center;border:double 4px ' +
      palette.foil +
      '}.cover h1{margin:2em 0}.cover p{margin-top:4em}small{letter-spacing:.18em}',
  );
  zip.file(
    'OPS/cover.xhtml',
    doc(
      title,
      '<section epub:type="cover" class="cover"><small>INK &amp; CODE</small><h1>' +
        esc(title) +
        '</h1><p>' +
        esc(author) +
        '</p></section>',
    ),
  );
  const nav = chapters
    .map((c, i) => '<li><a href="part' + i + '.xhtml">' + esc(c.title) + '</a></li>')
    .join('');
  zip.file(
    'OPS/nav.xhtml',
    doc(
      '目录',
      '<nav epub:type="toc"><h1>目录</h1>' +
        (description ? '<p>' + esc(description) + '</p>' : '') +
        '<ol>' +
        nav +
        '</ol></nav>',
    ),
  );
  chapters.forEach((c, i) =>
    zip.file(
      'OPS/part' + i + '.xhtml',
      doc(
        c.title,
        '<section epub:type="chapter"><h1>' +
          esc(c.title) +
          '</h1><p>' +
          esc(c.body).replaceAll('\n', '</p><p>') +
          '</p></section>',
      ),
    ),
  );
  const items = ['cover', 'nav', ...chapters.map((_, i) => 'part' + i)];
  zip.file(
    'OPS/content.opf',
    xml +
      '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:uuid:' +
      randomUUID() +
      '</dc:identifier><dc:language>zh-CN</dc:language><dc:title>' +
      esc(title) +
      '</dc:title>' +
      (author ? '<dc:creator>' + esc(author) + '</dc:creator>' : '') +
      '<meta property="dcterms:modified">' +
      new Date().toISOString().slice(0, 19) +
      'Z</meta></metadata><manifest><item id="styles" href="book.css" media-type="text/css"/>' +
      items
        .map(
          (id) =>
            '<item id="' +
            id +
            '" href="' +
            id +
            '.xhtml" media-type="application/xhtml+xml"' +
            (id === 'nav' ? ' properties="nav"' : '') +
            '/>',
        )
        .join('') +
      '</manifest><spine>' +
      items.map((id) => '<itemref idref="' + id + '"/>').join('') +
      '</spine></package>',
  );
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export async function pdf(volume: Collection) {
  const { title, author, description, chapters } = volume;
  const palette = bindings[volume.binding];
  const font = join(process.cwd(), 'assets', 'collection', 'NotoSerifSC-Regular.ttf');
  const doc = new PDFDocument({
    size: 'A5',
    margin: 46,
    bufferPages: true,
    font,
    info: { Title: title, Author: author, Creator: 'Ink&Code' },
  });
  const chunks: Buffer[] = [];
  const output = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const { width, height } = doc.page;
  const line = width - 92;
  doc.rect(0, 0, width, height).fill(palette.ink);
  doc
    .lineWidth(0.65)
    .rect(17, 17, width - 34, height - 34)
    .stroke(palette.foil);
  doc.circle(width / 2, 114, 13).fill(palette.foil);
  for (let i = 0; i < 8; i++)
    doc
      .moveTo(18, 420 + i * 9)
      .bezierCurveTo(164, 480 + i * 9, 270, 360 + i * 10, width - 18, 407 + i * 9)
      .stroke(palette.sky);
  doc
    .fillColor(palette.foil)
    .fontSize(10)
    .text('INK & CODE', 46, 50, { characterSpacing: 3, align: 'center', width: line });
  doc
    .fontSize(title.length > 40 ? 17 : title.length > 18 ? 22 : 28)
    .text(title, 46, 176, { width: line, align: 'center', lineGap: 4 });
  doc.fontSize(11).text(author, 46, 478, { width: line, align: 'center' });
  const ink = '#192634';
  doc.addPage();
  doc.fillColor(ink).fontSize(24).text('目录').moveDown(0.75);
  if (description) doc.fontSize(11).text(description, { lineGap: 5 }).moveDown();
  chapters.forEach((c, i) => {
    if (doc.y > height - 92) doc.addPage();
    doc
      .fontSize(12)
      .fillColor(ink)
      .text(String(i + 1).padStart(2, '0') + '　' + c.title, { width: line, lineGap: 4, goTo: 'part' + i })
      .moveDown(0.6);
  });
  chapters.forEach((c, i) => {
    doc.addPage();
    doc.addNamedDestination('part' + i, 'Fit');
    doc.outline.addItem(c.title);
    doc
      .fillColor('#936831')
      .fontSize(10)
      .text('第 ' + (i + 1) + ' 章')
      .moveDown();
    doc.fillColor(ink).fontSize(20).text(c.title, { width: line, lineGap: 4 }).moveDown(0.9);
    doc.fontSize(12).text(c.body, { width: line, lineGap: 6, paragraphGap: 5 });
  });
  // Add folios after typesetting. A pageAdded handler would also change
  // the text state of the paragraph that flows onto the next page.
  const { count } = doc.bufferedPageRange();
  for (let page = 1; page < count; page++) {
    doc.switchToPage(page);
    doc.page.margins.bottom = 0;
    doc
      .fillColor('#857256')
      .fontSize(9)
      .text(String(page), 0, height - 31, { width, align: 'center', lineBreak: false });
  }
  doc.end();
  return output;
}
