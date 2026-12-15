import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { merchantInfo } from '../lib/merchant';
import { chooseOffer, price } from '../lib/offers';
import { supportMessage, ticketScope, submitTicket } from '../lib/support';
import { visibleBooks, importPersonalText } from '../lib/personal-reading';

test('preview only uses known prices and filters unsafe seller fields', () => {
  assert.equal(price(chooseOffer('year').fen), '¥288');
  assert.equal(chooseOffer('year').days, 365);
  assert.equal(chooseOffer('0.01').days, 30);
  assert.equal(price(chooseOffer('0.01').fen), '¥29');
  assert.deepEqual(
    merchantInfo({
      MERCHANT_LICENSE_URL: 'javascript:alert(1)',
      SUPPORT_EMAIL: 'not-mail',
      SUPPORT_PHONE: 'xxx',
    }),
    { license: '', email: '', phone: '', name: '', filing: '' },
  );
  assert.equal(supportMessage('   '), '');
  assert.equal(supportMessage('x'.repeat(1501)), '');
});
test(
  'legacy uploads stay off the public shelf and user support tickets are isolated',
  { skip: process.env.REFERENCE_DB_TEST !== '1' },
  async () => {
    const db = new PrismaClient(),
      rollback = new Error('rollback');
    const list = process.env.PUBLIC_LIBRARY_BOOK_IDS;
    try {
      await db.$transaction(async (tx) => {
        const create = () => tx.user.create({ data: { email: randomUUID() + '@example.invalid' } });
        const a = await create(),
          b = await create();
        const doc = await importPersonalText(tx, a.id, '私人文章', '一段正文');
        const upload = await tx.book.create({
          data: { userId: a.id, title: '待审核书籍', format: 'epub', fileSize: 0, originalUrl: '' },
        });
        const ids = [doc.id, upload.id];
        const count = () => tx.book.count({ where: { id: { in: ids }, AND: visibleBooks() } });
        process.env.PUBLIC_LIBRARY_BOOK_IDS = '';
        assert.equal(await count(), 0);
        process.env.PUBLIC_LIBRARY_BOOK_IDS = ids.join(',');
        assert.equal(await count(), 0);
        assert.equal(await tx.book.count({ where: { id: { in: ids }, AND: visibleBooks(b.id) } }), 0);
        assert.equal(await tx.book.count({ where: { id: { in: ids }, AND: visibleBooks(a.id) } }), 2);
        assert.equal(await submitTicket(tx, a.id, '无效类别', '无效'), false);
        for (let i = 0; i < 5; i++) assert.ok(await submitTicket(tx, a.id, '使用问题', '测试问题'));
        assert.equal(await submitTicket(tx, a.id, '使用问题', '过量'), false);
        assert.equal(await tx.supportTicket.count({ where: ticketScope(b.id, false) }), 0);
        assert.equal(await tx.supportTicket.count({ where: ticketScope(a.id, false) }), 5);
        throw rollback;
      });
    } catch (e) {
      if (e !== rollback) throw e;
    } finally {
      if (list === undefined) delete process.env.PUBLIC_LIBRARY_BOOK_IDS;
      else process.env.PUBLIC_LIBRARY_BOOK_IDS = list;
      await db.$disconnect();
    }
  },
);
