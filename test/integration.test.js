import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';

test('the Bitrix24 client sends CRM requests and decodes the API responses', async (t) => {
  const contact = { ID: '11', NAME: 'Test' };
  const expected = new Map([
    ['GET /app.info', {}],
    ['GET /user.current', { NAME: 'Test user' }],
    ['POST /crm.contact.add', 11],
    ['POST /crm.contact.get', contact],
    ['POST /crm.contact.list', [contact]],
    ['POST /crm.deal.add', 22],
    ['POST /tasks.task.add', { task: { id: 33 } }],
  ]);
  const calls = [];
  const server = createServer((req, res) => {
    const key = `${req.method} ${req.url}`;
    calls.push(key);
    req.resume();
    res.writeHead(expected.has(key) ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ result: expected.get(key) }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));

  // The client singleton reads its URL when its module is first imported.
  const previousUrl = process.env.BITRIX24_WEBHOOK_URL;
  t.after(() => {
    if (previousUrl === undefined) delete process.env.BITRIX24_WEBHOOK_URL;
    else process.env.BITRIX24_WEBHOOK_URL = previousUrl;
  });
  process.env.BITRIX24_WEBHOOK_URL = `http://127.0.0.1:${server.address().port}`;
  const { bitrix24Client: client } = await import('../build/bitrix24/client.js');
  assert.equal(await client.validateWebhook(), true);
  assert.deepEqual(await client.getCurrentUser(), { NAME: 'Test user' });
  assert.equal(await client.createContact({ NAME: 'Test' }), '11');
  assert.deepEqual(await client.getContact('11'), contact);
  assert.deepEqual(await client.listContacts({ start: 0 }), [contact]);
  assert.equal(await client.createDeal({ TITLE: 'Test deal', CONTACT_ID: '11' }), '22');
  assert.equal(await client.createTask({ TITLE: 'Test task', UF_CRM_TASK: ['C_11', 'D_22'] }), '33');
  assert.deepEqual(calls, [...expected.keys()]);
});
