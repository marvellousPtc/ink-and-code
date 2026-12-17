import assert from 'node:assert/strict';
import test from 'node:test';
import {
  acceptedImportTypes,
  editFileTitle,
  emptyFileTitle,
  importFileError,
  titleForFile,
} from '../lib/import-title';

test('dragged files follow the same extension rules as the picker in each import mode', () => {
  const shared = ['.txt', '.md', '.markdown', '.html', '.htm', '.epub'];
  for (const personal of [true, false]) {
    const allowed = personal ? [...shared, '.pdf'] : shared;
    assert.deepEqual(acceptedImportTypes(personal).split(','), allowed);
    for (const ext of allowed) {
      const file = { name: '书名.修订' + ext.toUpperCase(), size: 1 };
      assert.equal(importFileError({ 0: file, length: 1 }, personal), '');
    }
    for (const name of ['书名.epub.zip', 'txt', '书名']) {
      assert.match(importFileError([{ name, size: 1 }], personal), /格式/);
    }
  }
  assert.match(importFileError([{ name: '书名.PdF', size: 1 }], false), /格式/);
});

test('only one nonempty file of at most 8 MB can be imported at once', () => {
  const file = { name: '摘录.txt', size: 8 * 1024 * 1024 };
  for (const personal of [true, false]) {
    assert.match(importFileError([], personal), /选择/);
    assert.match(importFileError([file, file], personal), /一个文件/);
    assert.match(importFileError([{ ...file, size: 0 }], personal), /空/);
    assert.equal(importFileError([file], personal), '');
    assert.match(importFileError([{ ...file, size: file.size + 1 }], personal), /8 MB/);
  }
});

test('replacing a selected file updates only an automatic title', () => {
  const first = titleForFile(emptyFileTitle, '原版.EPUB');
  assert.equal(titleForFile(first, '新书.第 2 版.pdf').value, '新书.第 2 版');
  const manual = editFileTitle('阅读计划');
  assert.equal(titleForFile(manual, '新书.epub').value, '阅读计划');
  assert.equal(titleForFile(editFileTitle('  '), '新书.epub').value, '新书');
});
