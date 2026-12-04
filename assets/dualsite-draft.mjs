// 舊站作答草稿（u2-06、u2-07 共用外框）：重新整理或關頁後，回到同一關原本的題目與作答。
// 只存在這台電腦的 localStorage，不上傳，也不改判分、上傳欄位或過關紀錄。
// 鍵：ybs:draft:v1:<課程>:<活動序號>:<練習版本>:<上傳標記>:<身分>；身分＝帳號 uid 或訪客班座。
// 內容只有出題種子、題目雜湊、學生作答（view.draft()）與累積答對；不存題目資料或正解。
// 題目雜湊不符（產題或題目版本變了）即丟棄；過關、登出清除；換人登入時清掉其他身分的草稿。
// 儲存失敗（私密模式、空間不足）一律靜默略過，不影響作答。
const PREFIX = 'ybs:draft:v1:';
const TTL = 7 * 24 * 3600 * 1000;
// 與 activity-flow 的 shellContentKey 相同：物件鍵序不影響比對，陣列順序仍有意義。
export const draftContentKey = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
// 非加密雜湊（cyrb53），只用來判斷是否同一題，不保存題目內容。
export const draftHash = text => {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};
export const draftRandom = seed => { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };
const storage = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const isSeed = n => Number.isInteger(n) && n > 0 && n <= 2147483647;
const isRef = m => !!m && isSeed(m.seed) && typeof m.qh === 'string' && m.qh.length <= 24;
// 完整題目指紋：去重用 questionKey 之外，再雜湊整份題目（略過答案欄位，避免由雜湊反推正解）。
const HIDDEN = new Set(['answer', 'answers', 'expected', 'solution', 'correct']);
const visible = value => Array.isArray(value) ? value.map(visible) : value && typeof value === 'object'
  ? Object.fromEntries(Object.entries(value).filter(([k]) => !HIDDEN.has(k)).map(([k, v]) => [k, visible(v)])) : value;
const fingerprint = (key, inst) => draftHash(key) + '.' + draftHash(draftContentKey(visible(inst)));
// 同一活動（課程＋活動序號）的鍵前綴與身分；版本、上傳標記可能含其他字元，身分固定在最後一段。
const activityOf = key => key.slice(PREFIX.length).split(':').slice(0, 2).join(':');
const ownerOf = key => key.slice(key.lastIndexOf(':') + 1);

export function shellAttachDraft(s) {
  const { cfg, R, $ } = s;
  const version = [cfg.course || '', cfg.week, cfg.progressVersion || '', cfg.uploadMarker || ''].map(String).join(':');
  const owner = () => s.teacher || !s.ident ? null : s.accountUid ? 'uid-' + s.accountUid : 'seat-' + s.ident.cls + '-' + s.ident.seat;
  const keyOf = o => PREFIX + version + ':' + o;
  const qkey = (r, inst) => draftContentKey(r.questionKey ? r.questionKey(inst) : inst);
  const meta = new WeakMap(), keyMeta = new Map(), originals = R.map(r => r.gen);
  let forced = null;
  // 出題改由可重現的種子產生；回復時以相同種子重出並比對雜湊，題目資料本身不落地。
  R.forEach((r, ri) => {
    r.gen = rnd => {
      const plan = forced?.ri === ri ? forced : null;
      if (plan) forced = null;
      if (plan?.inst) return plan.inst;
      let inst, m;
      for (let k = 0; k < 20; k++) {
        const seed = Math.floor(rnd() * 2147483647) + 1;
        inst = originals[ri](draftRandom(seed));
        const key = qkey(r, inst); m = { seed, qh: fingerprint(key, inst) };
        keyMeta.set(key, m);
        if (!plan?.avoid?.has(key)) break;
      }
      meta.set(inst, m);
      return inst;
    };
  });
  // 依種子重出同一題；依序產題的活動（如 u2-07 兩份資料輪替）最多試 4 次。
  function regenerate(ri, m) {
    if (!isRef(m)) return null;
    for (let k = 0; k < 4; k++) {
      const inst = originals[ri](draftRandom(m.seed)), key = qkey(R[ri], inst);
      if (fingerprint(key, inst) === m.qh) { meta.set(inst, m); keyMeta.set(key, m); return { inst, key }; }
    }
    return null;
  }
  const remove = key => { try { storage()?.removeItem(key); } catch { /* 靜默降級 */ } };
  function keys() {
    const st = storage(), list = [];
    try { if (st && typeof st.key === 'function') for (let n = 0; n < st.length; n++) { const k = st.key(n); if (k?.startsWith(PREFIX)) list.push(k); } } catch { /* 靜默降級 */ }
    return list;
  }
  function read(o) {
    let rec = null;
    try { rec = JSON.parse(storage()?.getItem(keyOf(o)) || 'null'); } catch { rec = null; }
    const ok = rec && rec.v === 1 && Number.isFinite(rec.t) && Date.now() - rec.t < TTL && rec.rounds && typeof rec.rounds === 'object' && !Array.isArray(rec.rounds);
    if (!ok) { if (rec) remove(keyOf(o)); return null; }
    return rec;
  }
  function write(o, rec) {
    try {
      if (!Object.keys(rec.rounds).length) storage()?.removeItem(keyOf(o));
      else storage()?.setItem(keyOf(o), JSON.stringify(rec));
    } catch { /* 私密模式或空間不足：不保存草稿，照常作答。 */ }
  }
  const eligible = () => !!owner() && !s.identityRevoked && s.isIdentityCurrent?.() !== false;
  function save() {
    if (!eligible() || !s.handle || typeof s.handle.draft !== 'function') return;
    const o = owner(), ri = s.ri, rec = read(o) || { v: 1, rounds: {} };
    if (s.answerState === 'passed') delete rec.rounds[ri];
    else {
      const m = meta.get(s.inst);
      if (!m) return;
      const correct = [...(s.correctKeys || [])].map(k => keyMeta.get(k)).filter(Boolean);
      if (s.answerState === 'correct') rec.rounds[ri] = { streak: s.streak, correct, state: 'correct' };
      else {
        let draft;
        try { draft = s.handle.draft(); } catch { return; }
        const wrong = s.answerState === 'wrong' && typeof s.lastAnswerKey === 'string';
        rec.rounds[ri] = { seed: m.seed, qh: m.qh, draft, streak: s.streak, correct, state: wrong ? 'wrong' : 'work', ...(wrong ? { ah: draftHash(s.lastAnswerKey) } : {}) };
      }
    }
    rec.cur = ri; rec.t = Date.now();
    write(o, rec);
  }
  // 檢查並重建一關的草稿；任何一項不符就整關丟棄。
  function prepare(ri, saved) {
    if (!saved || typeof saved !== 'object' || !Array.isArray(saved.correct) || saved.correct.length > 1) return null;
    if (!Number.isInteger(saved.streak) || saved.streak !== saved.correct.length) return null;
    const correct = saved.correct.map(m => regenerate(ri, m));
    if (correct.some(x => !x)) return null;
    const plan = { streak: saved.streak, correctKeys: correct.map(x => x.key), state: saved.state };
    if (saved.state === 'correct') { if (!saved.streak) return null; plan.avoid = new Set(plan.correctKeys); return plan; }
    if (!['work', 'wrong'].includes(saved.state)) return null;
    const current = regenerate(ri, saved);
    if (!current) return null;
    return { ...plan, inst: current.inst, draft: saved.draft, ah: saved.ah };
  }
  function apply(plan) {
    s.streak = plan.streak; s.correctKeys = new Set(plan.correctKeys);
    if (plan.inst && typeof s.handle?.restoreDraft === 'function') { try { s.handle.restoreDraft(plan.draft); } catch { /* 作答無法還原時保留同一題 */ } }
    if (plan.state === 'wrong' && plan.inst) {
      const key = draftContentKey(s.handle.get());
      if (draftHash(key) === plan.ah) { s.answerState = 'wrong'; s.lastAnswerKey = key; }
    }
    s.renderStreak();
  }
  const load = s.load;
  s.load = i => {
    const o = owner();
    let plan = null;
    if (eligible() && (s.ri !== i || !s.handle)) {
      const rec = read(o), saved = rec?.rounds?.[i];
      if (saved) {
        plan = prepare(i, saved);
        if (!plan) { delete rec.rounds[i]; write(o, rec); }
      }
    }
    if (plan) { s.previousKey = null; forced = { ri: i, inst: plan.inst, avoid: plan.avoid }; }
    try { load(i); } finally { forced = null; }
    if (plan) apply(plan);
    s.changed();
  };
  // 開始作答：清掉其他身分的草稿與本活動的舊版本；本人其他活動的草稿保留。再回到最後作答的關卡。
  s.setLevel = l => {
    const o = owner(), mine = o && keyOf(o), here = activityOf(keyOf('x'));
    if (o) for (const k of keys()) if (ownerOf(k) !== o || (activityOf(k) === here && k !== mine)) remove(k);
    const rec = o && read(o), cur = rec?.cur;
    if (Number.isInteger(cur) && cur >= 0 && cur < R.length && rec.rounds[cur]) return s.load(cur);
    const i = R.findIndex(r => r.lv === l);
    s.load(i >= 0 ? i : 0);
  };
  const changed = s.changed, fresh = s.fresh;
  s.changed = () => { changed(); save(); };
  s.fresh = (...args) => { fresh(...args); save(); };
  // 登出／換人：清除這位學生在本機的所有草稿。
  const swap = $('b-swap'), onSwap = swap.onclick;
  swap.onclick = event => {
    const o = owner(), result = onSwap?.call(swap, event);
    if (o && !s.ident) for (const k of keys()) if (ownerOf(k) === o) remove(k);
    return result;
  };
  // 自動失效（uid:null）保留草稿，重新驗證同 UID 後才還原。
  // 共用登入模組直接清除明確登出的帳號草稿；此處也接收明確登出通知，班座草稿不受影響。
  const clearAccounts = () => { for (const k of keys()) if (ownerOf(k).startsWith('uid-')) remove(k); };
  const win = typeof window !== 'undefined' ? window : null;
  win?.addEventListener?.('ybs-report-auth', event => { if (!event?.detail?.uid && event?.detail?.reason === 'logout') clearAccounts(); });
  win?.addEventListener?.('storage', event => { if (event?.key === 'ybslab:account-logout') clearAccounts(); });
}
