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

for (const cache of [false, true]) test(`寫入成功但 XP ${cache ? '僅快取' : '讀取失敗'}，下次 tick 補讀確認後停止`, async () => {
  const h = await setupXP();
  h.control.failRead = !cache; h.control.cache = cache;
  await h.pass(0);
  assert.equal(h.mock.writes.length, 1);
  assert.equal(h.api.hasPending(), false);
  assert.equal(h.queries.length, 2);
  assert.equal(h.el('xp-total').textContent, '80 XP');
  h.control.failRead = false; h.control.cache = false;
  await h.tick();
  assert.equal(h.queries.length, 3);
  assert.equal(h.el('xp-total').textContent, '95 XP');
  assert.match(h.el('verdict').textContent, /本關 XP：\+10 過關、\+5 準時/);
  await h.tick(); await h.online();
  assert.equal(h.queries.length, 3);
});

for (const cache of [false, true]) test(`XP ${cache ? '快取' : '失敗'}最多補讀 5 次；online 與 tick 共用上限，新上傳可重新確認`, async () => {
  const h = await setupXP();
  h.control.failRead = !cache; h.control.cache = cache;
  await h.pass(0);
  for (let i = 0; i < 5; i++) {
    if (i % 2) await h.online(); else await h.tick();
    assert.equal(h.queries.length, 3 + i);
  }
  h.control.failRead = false; h.control.cache = false;
  for (let i = 0; i < 45; i++) { await h.tick(); await h.online(); }
  assert.equal(h.queries.length, 7);
  assert.equal(h.el('xp-total').textContent, '80 XP');
  await h.pass(1);
  assert.equal(h.queries.length, 8);
  assert.equal(h.el('xp-total').textContent, '110 XP');
});

test('待確認刷新讀取中不重複補讀；換帳號清除旗標，舊讀取不能污染新帳號', async () => {
  const h = await setupXP();
  h.control.failRead = true; await h.pass(0);
  h.control.failRead = false;
  let release; h.control.holdRead = new Promise(resolve => { release = resolve; });
  await h.tick(); await h.online(); await h.tick();
  assert.equal(h.queries.length, 3);
  h.control.holdRead = null;
  await h.switchAccount();
  assert.equal(h.el('xp-total').textContent, '0 XP');
  const count = h.queries.length;
  release(); await settle();
  await h.tick(); await h.online();
  assert.equal(h.queries.length, count);
  assert.equal(h.el('xp-total').textContent, '0 XP');
  assert.equal(h.queries.at(-1).owner, 'session-two');
});
