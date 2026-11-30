// 真實 login.js 的定時 flush、shell 與 XP 核心；只替換 DOM、時鐘及 Firebase I/O。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {Element} from './activity-dom.mjs';
import {sessionFirebase} from './login-session.mjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
export const settle = () => new Promise(resolve => setImmediate(resolve));
export async function setupXP({sources = {}, history = 1} = {}) {
  const body = new Element('body'), timers = [], queries = [], events = new Map();
  const at = Date.now(), uid = 'session-one';
  const records = Array.from({length:history * 4}, (_, i) => ({uid, activity:1 + Math.floor(i / 4), round:i % 4, passedAt:at}));
  const local = new Map([['mock:session-user', JSON.stringify({uid, email:'cgjh9990001@ybslab-edu.github.io', isAnonymous:false, providerData:[{providerId:'password'}]})]]);
  const session = new Map();
  const storage = map => ({getItem:key => map.get(key) ?? null, setItem:(key, value) => map.set(key, value), removeItem:key => map.delete(key)});
  const context = vm.createContext({URL, YBS_FULLREV_CONFIG:{enabled:false},
    location:{pathname:'/ybs-old/115-g9/u2-06/', protocol:'https:'},
    localStorage:storage(local), sessionStorage:storage(session), queueMicrotask,
    setInterval(fn, ms) { assert.equal(ms, 60000); timers.push(fn); }, setTimeout(){},
    addEventListener:(name, fn) => events.set(name, fn),
    document:{body, cookie:'ybslab_browser=1', querySelector:() => null,
      createElement:tag => new Element(tag), head:{appendChild:script => queueMicrotask(() => script.onload())},
      getElementById(id) {
        const el = body.querySelector('#' + id);
        if (el?.tagName === 'FORM') { el.a = el.querySelector('[name="a"]'); el.p = el.querySelector('[name="p"]'); }
        return el;
      }},
    TEACHER:{remembered:() => false, remember(){}},
    ACTIVITIES:Array.from({length:history + 1}, (_, i) => ({course:'115-g9', week:i + 1, codes:['資S-IV-1'], rounds:['甲','乙','丙','丁']})),
    activityOpenAt:() => at - 864e5, isActivityOpen:() => true
  });
  context.window = context;
  vm.runInContext(sessionFirebase, context);
  const mock = context.__sessionMock, db = context.firebase.apps[0].firestore();
  context.firebase.firestore.FieldValue.serverTimestamp = () => at;
  const control = {fail:() => false, hold:null, failRead:false, cache:false, holdRead:null};
  db.collection = path => ({where(field, op, owner) {
    assert.deepEqual([path, field, op, owner], ['ybsCourses/115-g9/attempts', 'uid', '==', context.api.profile().uid]);
    return {async get() {
      queries.push({path, owner, documents:records.length});
      if (control.holdRead) await control.holdRead;
      if (control.failRead) throw Error('synthetic read failure');
      return {metadata:{fromCache:control.cache}, docs:records.filter(r => r.uid === owner).map(data => ({data:() => ({...data})}))};
    }};
  }});
  const doc = db.doc;
  db.doc = path => {
    const ref = doc(path);
    return {...ref, async set(data) {
      if (control.hold) await control.hold;
      if (control.fail(data)) throw Error('synthetic offline');
      await ref.set(data);
      if (!records.some(r => r.uid === data.uid && r.activity === data.activity && r.round === data.round)) records.push({...data});
    }};
  };
  vm.runInContext(read('assets/xp.js') + '\n' + (sources.login ?? read('assets/login.js')) + '\n' + (sources.shell ?? read('assets/shell.js')) + `
    globalThis.api = YBS;
    let n = 0;
    const APP = SHELL({course:'115-g9', week:${history + 1}, title:'合成活動', rounds:[0,1,2,3].map(i => ({name:'關' + i, lv:1, gen:() => ({n:++n}), view:() => ({get:() => null}), check:() => true}))});
  `, context);
  await settle();
  const el = id => body.querySelector('#' + id);
  assert.equal(el('g-whobtns').hidden, false, '沿用 mock 帳號並完成名冊確認');
  el('g-isme').click();
  await settle();
  const display = () => ['xp-level','xp-total','xp-title','xp-next'].map(id => el(id).textContent);
  return {api:context.api, mock, control, queries, el, display,
    async online() { await events.get('online')(); await settle(); },
    async switchAccount() {
      await mock.auth.signInWithEmailAndPassword('cgjh9990002@ybslab-edu.github.io');
      await settle();
      el('g-isme').click(); await settle();
    },
    async tick() { for (const fn of timers) await fn(); await settle(); },
    async pass(round) {
      vm.runInContext('APP.load(' + round + ')', context);
      el('b-send').click(); el('b-next-group').click(); el('b-send').click();
      await settle();
    }
  };
}

export async function simulateXP(sources, passes = 0) {
  const h = await setupXP({sources, history:5}), displays = [h.display()];
  for (let minute = 1; minute <= 45; minute++) {
    if (minute % 10 === 0 && minute / 10 <= passes) { await h.pass(minute / 10 - 1); displays.push(h.display()); }
    await h.tick();
  }
  return {queries:h.queries.length, documents:h.queries.reduce((sum, q) => sum + q.documents, 0), writes:h.mock.writes.length, displays};
}
