// Canonical extraction: ybs-old a38519a, 115-g9/u2-06/index.html.
const shellHintNext = (level, round) => level >= 3 ? 3 : level === 1 && !round.steps ? 3 : level + 1;
const shellContentKey = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
export const shellCreateHints = s => {
  const { $, esc, R } = s;
  let level = 0, submitted = false, demonstrating = false;
  const txt = (v, i) => typeof v === 'function' ? v(i) : (v || '');
  function closeDemo(focus = false) {
    demonstrating = false;
    $('hint-demo').hidden = true; $('demo-content').innerHTML = '';
    $('original-work').hidden = false;
    if (focus) { s.changed(); renderHints(); $('b-demo').focus(); }
  }
  function renderHints() {
    const r = R[s.ri];
    $('hint-ladder').hidden = s.teacher;
    $('b-hint').disabled = !submitted || level >= 3 || demonstrating;
    $('b-hint').hidden = s.teacher;
    $('b-hint').title = !submitted ? '先試著送出一次，就能看提示。' : level >= 3 ? '已解鎖全部提示。看提示不影響分數與經驗值。' : '看提示不影響分數與經驗值。';
    $('hint-content').innerHTML = (level >= 1 ? '<h3>第 1 層：方向</h3><div>' + txt(r.tip, s.inst) + '</div>' : '') +
      (level >= 2 && r.steps ? '<h3>第 2 層：拆步驟</h3><div>' + txt(r.steps, s.inst) + '</div>' : '') +
      (level >= 3 ? '<h3>第 3 層：看一題示範</h3><p>用另一組資料練習，再回原題自己做。</p>' : '');
    $('b-demo').hidden = level < 3 || demonstrating;
  }
  function resetHints() { closeDemo(); level = 0; submitted = false; renderHints(); }
  function hintSubmitted(wrong) {
    if (s.teacher) return;
    submitted = true;
    if (wrong) level = shellHintNext(level, R[s.ri]);
    renderHints();
  }
  $('b-hint').onclick = () => {
    if (!submitted || demonstrating || s.teacher) return;
    level = shellHintNext(level, R[s.ri]); renderHints();
  };
  $('b-demo').onclick = async () => {
    if (level < 3 || demonstrating || s.teacher) return;
    const r = R[s.ri], box = document.createElement('div');
    $('demo-content').innerHTML = '';
    // 演出型活動的 fill 只排卡片，尚未完成演出，改用 learn 說明。
    const originalHandle=s.handle, identity=s.identityGeneration;
    let provided=null;
    if(s.adapter?.demonstration){
      try { provided=await s.adapter.demonstration(s.ri); } catch(error) { s.onError?.(error); return; }
      if(identity!==s.identityGeneration || originalHandle!==s.handle) return;
    }
    let example = provided?.instance || null;
    if (!r.hintExample && !s.adapter && typeof s.handle.fill === 'function' && !r.manualAttempt) {
      const key = i => shellContentKey(r.questionKey ? r.questionKey(i) : i);
      const originalKey = key(s.inst);
      for (let draw = 0; draw < 20; draw++) {
        const candidate = r.gen(Math.random);
        if (key(candidate) !== originalKey) { example = candidate; break; }
      }
    }
    if (example) {
      try {
        const field = document.createElement('fieldset');
        field.innerHTML = '<legend>另一題示範（已填好）</legend><div class="demo-question">' +
          (r.instruction ? txt(r.instruction, example) : txt(r.now, example) + '<br>' + txt(r.goal, example)) + '</div><div class="demo-stage"></div>';
        const handle = r.view(example, field.querySelector('.demo-stage'), {changed() {}, attempt() {}, esc,demonstration:true,datasetToken:provided?.datasetToken,previewChart:provided?.previewChart});
        handle.fill(provided?.answer);
        if (!s.adapter && r.check(example, handle.get()) !== true) throw new Error('此關無法自動完成');
        field.disabled = true; box.appendChild(field);
        box.insertAdjacentHTML('beforeend', '<div class="demo-why"><h3>為什麼這樣做</h3>' +
          (r.steps ? txt(r.steps, example) : '') + '<p>' + esc(r.learn || '依照本關規則完成上面的操作。') + '</p>' +
          (r.peek ? r.peek(example, handle.get()) : '') + '</div>');
      } catch (e) { example = null; box.innerHTML = ''; }
    }
    if (r.hintExample) r.hintExample(box);
    else if (!example) box.innerHTML = '<h3>這一關的說明</h3>' + (r.learn ? '<p>' + esc(r.learn) + '</p>' : '<p>' + txt(r.now, s.inst) + '</p><p>' + txt(r.goal, s.inst) + '</p><p>' + txt(r.tip, s.inst) + '</p>');
    // view/fill/get 完成後才改 ID，避免破壞活動內的選取器；掛入頁面前與原題隔離。
    const demoIds = new Map();
    box.querySelectorAll('[id]').forEach((el, index) => {
      const id = 'hint-example-' + index;
      demoIds.set(el.id, id); el.id = id;
    });
    for (const attr of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) {
      box.querySelectorAll('[' + attr + ']').forEach(el => {
        el.setAttribute(attr, el.getAttribute(attr).split(/\s+/).map(id => demoIds.get(id) || id).join(' '));
      });
    }
    $('demo-content').appendChild(box);
    demonstrating = true; $('original-work').hidden = true; $('sec3').hidden = true;
    $('hint-demo').hidden = false; renderHints(); $('b-demo-back').focus();
  };
  $('b-demo-back').onclick = () => closeDemo(true);
  return { renderHints, resetHints, hintSubmitted, closeDemo, isHintDemo: () => demonstrating };
};

// 任務說明自動比對數字；活動可用 data-changed="穩定名稱" 標記額外題目區域。
// 只包住改變的文字數字，不改屬性、輸入值或事件；首次出題與跨關不標示。
const shellQuestionRegions = $ => [$('says'), ...$('stage').querySelectorAll('[data-changed]')];
const shellNumberPattern = /[-−]?\d+(?:[,，]\d{3})*(?:\.\d+)?/g;
const shellQuestionNumbers = $ => shellQuestionRegions($).map(el => (el.textContent || '').match(shellNumberPattern) || []);
const shellHighlightQuestion = ($, previous) => {
  if (!previous || typeof document.createTextNode !== 'function') return;
  shellQuestionRegions($).forEach((el, region) => {
    let index = 0;
    const visit = parent => [...parent.childNodes].forEach(node => {
      if (node.nodeType === 1) {
        if (!['SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName)) visit(node);
      } else if (node.nodeType === 3) {
        const text = node.textContent;
        let start = 0;
        for (const match of text.matchAll(shellNumberPattern)) {
          const changed = previous[region]?.[index++] !== match[0];
          if (!changed) continue;
          parent.insertBefore(document.createTextNode(text.slice(start, match.index)), node);
          const mark = document.createElement('span');
          mark.className = 'question-changed'; mark.textContent = match[0];
          parent.insertBefore(mark, node); start = match.index + match[0].length;
        }
        if (start) node.textContent = text.slice(start);
      }
    });
    visit(el);
  });
};

export const shellCreateRoundFlow = (s) => {
  const { $, esc, R } = s;
  const txt = (v, inst) => typeof v === 'function' ? v(inst) : (v || '');
  const seed = () => { let s = (Math.random() * 2 ** 31) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } };
  // 按原順序顯示所有關卡與已完成標記。
  function renderRounds() {
    $('current-round-number').textContent = '第 ' + (s.ri + 1) + ' 關'; $('current-round-name').textContent = R[s.ri].name;
    $('rounds').innerHTML = R.map((r, i) => {
      const label = '第 ' + (i + 1) + ' 關', full = label + '：' + r.name + (s.done.has(i) ? '（已過關）' : '');
      return '<button type="button" class="' + (s.done.has(i) ? 'passed' : '') + '" data-i="' + i + '" aria-pressed="' + (i === s.ri) + '" title="' + esc(full) + '" aria-label="' + esc(full) + '"><span class="round-depth" aria-hidden="true"></span>' + label + '</button>';
    }).join('');
    $('rounds').querySelectorAll('button').forEach(b => {
      b.disabled = !s.ident && !s.teacher;
      b.onclick = () => s.load(+b.dataset.i);
      // 觸控瀏覽器不一定在接觸期間套用 :active；以 Pointer Events 提供一致的按下回饋。
      // 保留原生點擊與捲動，放開、捲動取消、離開及失去捕捉時都清除暫態。
      let pressing = null;
      b.onpointerdown = e => {
        if (b.disabled || !e.isPrimary || e.button !== 0) return;
        pressing = e.pointerId;
        b.classList.add('is-pressing');
      };
      const release = e => {
        if (e.pointerId !== pressing) return;
        pressing = null;
        b.classList.remove('is-pressing');
      };
      b.onpointerup = b.onpointercancel = b.onpointerleave = b.onlostpointercapture = release;
      b.onblur = () => { pressing = null; b.classList.remove('is-pressing'); };
    });
  }
  // 顯示累積答對的組數；保留 streak 名稱相容舊計數。
  function renderStreak() {
    $('round-status').textContent = '第 ' + (s.ri + 1) + ' 關／共 ' + R.length + ' 關．本關答對 ' + Math.min(s.streak, 2) + '/2';
    $('streak').innerHTML = '累積答對 ' + Math.min(s.streak, 2) + '/2 ' + [0, 1].map(i => '<i class="' + (i < s.streak ? 'on' : '') + '"></i>').join('');
  }
  // 同步送出狀態與電腦內部說明。
  function changed() {
    if (s.identityRevoked || s.busy || !s.handle) { $('b-send').disabled = true; return; }
    const ok = !s.handle.ready || s.handle.ready();
    const retained = !R[s.ri].manualAttempt && R[s.ri].confirmations !== 1;
    const sameAnswer = s.answerState === 'wrong' && shellContentKey(s.handle.get()) === s.lastAnswerKey;
    const unchanged = retained && sameAnswer;
    const finished = retained && (s.answerState === 'correct' || s.answerState === 'passed');
    $('b-send').disabled = !ok || unchanged || finished;
    $('send-hint').textContent = unchanged ? '先修改答案再送出' : finished ? '' : ok ? '' : '全部完成後才能送出。';
    const answerStatus = s.answerState === 'passed' ? '過關' : s.answerState === 'correct' ? '已送出：答對' : sameAnswer ? '已送出：還不對' : '作答中';
    if ($('answer-status').textContent !== answerStatus) $('answer-status').textContent = answerStatus;
    if (R[s.ri].peek) { $('sec3').hidden = false; $('peek').innerHTML = R[s.ri].peek(s.inst, s.handle.get()); } else $('sec3').hidden = true;
  }
  // 在 view 可能改動資料前保存內容；物件鍵序不影響比對，陣列順序仍有意義。
  const contentKey = shellContentKey;
  // 共用換題入口：「下一組」、既有演出流程、教師換題及重載同關皆排除前題。
  function fresh(afterSubmit = false) {
    s.closeDemo?.();
    s.answerState = null; s.lastAnswerKey = null;
    const r = R[s.ri], rnd = seed();
    const previousNumbers = s.previousKey === null ? null : shellQuestionNumbers($);
    let key;
    // 最多抽 20 次；單一題庫或一直抽到同題時仍可繼續操作。
    for (let draw = 0; draw < 20; draw++) {
      s.inst = r.gen(rnd);
      key = contentKey(r.questionKey ? r.questionKey(s.inst) : s.inst);
      if (key !== s.previousKey) break;
    }
    s.previousKey = key;
    $('says').innerHTML = r.instruction ? txt(r.instruction, s.inst) : '<span class="tk"><b>現在</b><span>' + txt(r.now, s.inst) + '</span></span><span class="tk"><b>要做到</b><span>' + txt(r.goal, s.inst) + '</span></span>' + (s.teacher && r.tip ? '<span class="tk tip"><b>提示</b><span>' + txt(r.tip, s.inst) + '</span></span>' : '');
    const identity = s.identityGeneration;
    $('stage').innerHTML = ''; s.handle = r.view(s.inst, $('stage'), {
      isCurrent:()=>identity===s.identityGeneration&&!s.identityRevoked&&s.isIdentityCurrent?.()!==false,
      onError:error=>s.onError?.(error),
      changed: () => { if (identity === s.identityGeneration && !s.identityRevoked) s.changed(); },
      attempt: () => { if (identity === s.identityGeneration && !s.identityRevoked) attempt(); }, esc });
    shellHighlightQuestion($, previousNumbers);
    renderStreak(); changed(); s.renderHints?.();
    if (afterSubmit) $('task-instructions')?.scrollIntoView?.({behavior: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'});
  }
  // 切換關卡並重設累積答對狀態。
  function load(i) { if (s.ri !== i) { s.previousKey = null; s.resetHints?.(); } s.ri = i; s.streak = 0; s.correctKeys = new Set(); $('verdict').hidden = true; renderRounds(); fresh(); s.cfg.onRoundLoaded?.(s); }
  // 保留既有測試／頁面使用的入口；等級不再影響關卡顯示。
  function setLevel(l) { const i = R.findIndex(r => r.lv === l); load(i >= 0 ? i : 0); }

  // 自行演出的活動可在開始演出時記次；預設仍由送出按鈕記次。
  function attempt() {
    if (s.isIdentityCurrent?.() === false) return;
    if (!s.teacher && !s.done.has(s.ri)) { s.prog.tries[s.ri] = Math.min(15, s.prog.tries[s.ri] + 1); s.saveProg(); }
  }
  $('b-send').onclick = () => s.submit();
  return { renderRounds, renderStreak, fresh, load, setLevel, attempt, changed };
};

// 沿用判題、累積確認與過關呈現流程。
export const shellCreateJudging = (s) => {
  const { cfg, $, esc, R } = s;
  const NEED = 2;
  // 依原判題結果更新累積確認與過關紀錄。
  async function submit() {
    if (s.busy || !s.handle || s.isIdentityCurrent?.() === false || s.isHintDemo?.()) return;
    const r = R[s.ri], retained = !r.manualAttempt && r.confirmations !== 1;
    const answer = s.handle.get(), answerKey = shellContentKey(answer);
    // 直接呼叫 submit 也不能重送未修改的錯答，或重算已答對的同一題。
    if (retained && (s.answerState === 'correct' || s.answerState === 'passed' ||
      (s.answerState === 'wrong' && s.lastAnswerKey === answerKey))) return;
    const handle=s.handle, identity=s.identityGeneration, ri=s.ri;
    let res,problem;
    try {
      s.busy=true; s.changed();
      res=await r.check(s.inst, answer);
    } catch (error) {
      problem=error;
    } finally {
      if (identity===s.identityGeneration && handle===s.handle) { s.busy=false; s.changed(); }
    }
    if (identity!==s.identityGeneration || handle!==s.handle || ri!==s.ri || s.isIdentityCurrent?.()===false) return;
    if(problem){s.onError?.(problem);return;}
    const v = $('verdict');
    if (!r.manualAttempt) s.attempt();
    s.hintSubmitted?.(res !== true);
    if (res !== true) {
      v.className = 'verdict no'; v.innerHTML = '<h3>還不對</h3><p></p><p class="small">' + (r.manualAttempt ? '調整後再演出一次。' : retained ? '修改答案後再送一次' : '已換新題；答錯不歸零，累積答對 2/2 就過關。') + '</p>';
      v.querySelector('p').textContent = res; v.hidden = false;
      // 演出型活動自行檢查固定雙組資料，須保留播放、斷電及逐步示範狀態。
      if (!retained && !r.manualAttempt) s.fresh(true);
      else { s.answerState = 'wrong'; s.lastAnswerKey = answerKey; s.changed(); }
      return;
    }
    if (retained) {
      const key = s.previousKey ?? shellContentKey(r.questionKey ? r.questionKey(s.inst) : s.inst);
      s.correctKeys ??= new Set();
      if (!s.correctKeys.has(key)) { s.correctKeys.add(key); s.streak++; }
      s.answerState = 'correct';
    } else s.streak += r.confirmations === 1 ? 2 : 1;
    if (s.streak < (r.confirmations ?? NEED)) {
      if (retained) {
        v.className = 'verdict mid';
        v.innerHTML = '<h3>答對了！累積答對 ' + s.streak + '/2</h3><p>按「下一組」挑戰不同資料，累積答對 2/2 就過關。</p><div class="btns"><button class="btn primary" id="b-next-group" type="button">下一組</button></div>';
        v.hidden = false; s.renderStreak(); s.changed();
        $('b-next-group').onclick = () => { v.hidden = true; s.fresh(true); };
        return;
      }
      v.className = 'verdict mid'; v.innerHTML = '<h3>答對了！再一組確認</h3><p>已經換成一組新的資料，再做一次，累積答對 2/2 就過關。</p>'; v.hidden = false;
      s.fresh(true); return;
    }
    const xpMessage = s.xp?.pass() || '';
    if (!s.teacher && !s.done.has(s.ri)) { s.done.add(s.ri); s.prog.mask |= 1 << s.ri; s.prog.time = Date.now(); s.saveProg(); s.upload(s.ri); }
    s.resetHints?.();
    const next = R.findIndex((x, i) => i > s.ri);
    v.className = 'verdict ok';
    v.innerHTML = '<h3>過關！</h3>' + (r.learn ? '<p>' + esc(r.learn) + '</p>' : '') + xpMessage + '<div class="btns">' +
      (next >= 0 ? '<button class="btn primary" id="b-next">下一關</button>' : endMsg()) + '</div>';
    v.hidden = false;
    s.answerState = 'passed';
    s.renderStreak(); s.renderRounds(); s.changed();
    if ($('b-next')) $('b-next').onclick = () => s.load(next);
    cfg.onRoundPassed?.(s);
  }
  // 最後一關過了，不代表整個活動完成：照實際過了幾關說（教師模式示範時直接顯示結語）
  function endMsg() {
    const got = R.filter((_, i) => s.done.has(i)).length;
    if (s.teacher || got === R.length) return '<p><strong>' + esc(cfg.finale || '全部完成！') + '</strong></p>';
    return '<p>這一關完成了！這個活動目前完成 ' + got + '／' + R.length + ' 關，還沒過的：' + R.filter((_, i) => !s.done.has(i)).map(r => esc(r.name)).join('、') + '。</p>';
  }
  return { submit };
};
