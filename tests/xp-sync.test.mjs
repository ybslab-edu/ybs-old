import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setupXP, settle, simulateXP} from './fixtures/xp-sync.mjs';

test('真實 login／shell：開頁 attempts 只查一次，空佇列 60 秒 tick 不再查，畫面不變', async () => {
  const h = await setupXP();
  assert.equal(h.queries.length, 1);
  assert.equal(h.el('xp-total').textContent, '80 XP');
  const before = h.display();
  await h.tick();
  assert.equal(h.queries.length, 1);
  assert.deepEqual(h.display(), before);
  assert.equal(h.el('sync').textContent, '✓ 紀錄已上傳給老師');
});

test('有待送時失敗不重讀，60 秒重試成功只重讀一次，保留 XP 及全過加成', async () => {
  const h = await setupXP();
  h.control.fail = () => true;
  await h.pass(0);
  assert.equal(h.queries.length, 1);
  assert.equal(h.el('xp-total').textContent, '80 XP');
  assert.match(h.el('verdict').textContent, /XP 待雲端紀錄確認/);
  h.control.fail = () => false;
  await h.tick();
  assert.equal(h.queries.length, 2);
  assert.equal(h.el('xp-total').textContent, '95 XP');
  assert.match(h.el('verdict').textContent, /本關 XP：\+10 過關、\+5 準時/);
  for (let i = 1; i < 4; i++) await h.pass(i);
  assert.equal(h.queries.length, 5);
  assert.equal(h.el('xp-total').textContent, '160 XP');
  assert.match(h.el('verdict').textContent, /\+20 全過/);
  await h.tick();
  assert.equal(h.queries.length, 5);
});

for (const partial of [false, true]) test(`一次 flush 多筆待送只重讀一次（部分失敗=${partial}）`, async () => {
  const h = await setupXP();
  let release;
  h.control.hold = new Promise(resolve => { release = resolve; });
  h.control.fail = data => partial && data.round === 1;
  const first = h.api.submit({activity:2, round:0, level:1, tries:2});
  await h.api.submit({activity:2, round:1, level:1, tries:2});
  assert.equal(h.queries.length, 1);
  release(); await first; await settle();
  assert.equal(h.queries.length, 2);
  assert.equal(h.mock.writes.length, partial ? 1 : 2);
  assert.equal(h.el('xp-total').textContent, partial ? '95 XP' : '110 XP');
});

test('離線 mock：45 分鐘閒置 1 次查詢；4 次過關為 5 次，XP 400→480', async () => {
  const idle = await simulateXP();
  assert.equal(idle.queries, 1);
  assert.equal(idle.documents, 20);
  assert.equal(idle.writes, 0);
  const active = await simulateXP(undefined, 4);
  assert.equal(active.queries, 5);
  assert.equal(active.writes, 4);
  assert.deepEqual(active.displays.map(display => display[1]), ['400 XP','415 XP','430 XP','445 XP','480 XP']);
});
