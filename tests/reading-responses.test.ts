import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, fetcher, get, post } from '../lib/fetcher';

test('an empty journal failure stays an HTTP error with a readable retry message', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 500 }));
  await assert.rejects(get('/api/journal'), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.code, 500);
    assert.match(error.message, /重试/);
    return true;
  });
});

test('a gateway page cannot leak HTML or parser details into the shelf', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('<html>gateway</html>', { status: 502 }));
  await assert.rejects(fetcher('/api/library/list'), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.code, 502);
    assert.doesNotMatch(error.message, /gateway|html|JSON/i);
    return true;
  });
});

test('an incomplete success is not an empty collection or a successful write', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ code: 200 }));
  await assert.rejects(fetcher('/api/library/list'), ApiError);
  await assert.rejects(post('/api/journal', { action: 'save' }), ApiError);
});

test('empty sessions and draft conflicts keep their error codes', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    url === '/api/journal'
      ? new Response(null, { status: 401 })
      : Response.json({ code: 409, message: '草稿已更新' }, { status: 409 }),
  );
  await assert.rejects(get('/api/journal'), { name: 'ApiError', code: 401 });
  await assert.rejects(post('/api/article/update', {}), {
    name: 'ApiError',
    code: 409,
    message: '草稿已更新',
  });
});

test('an empty journal for a new account and explicit null responses are valid', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    Response.json({
      code: 200,
      data: url === '/api/journal' ? { userId: 'new', books: [], entries: [] } : null,
    }),
  );
  assert.deepEqual(await fetcher('/api/journal'), { userId: 'new', books: [], entries: [] });
  assert.equal((await post('/api/article/delete', {})).data, null);
});
