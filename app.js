'use strict';
// Bluffkollen: the stations. core.js (stations, stars, sound, result) stays as it is; content.js holds the content.
// Note: core.js declares $, sk, shuffle, fmt and makeStore globally – they are used here, never redeclared.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pick = (a, n) => shuffle(a).slice(0, n);
const flagName = (f) => FLAGS[f][0];
const lc = (t) => t.charAt(0).toLowerCase() + t.slice(1);

const STATIONS = [
  { id: 'signal', max: 5, start: startSignal, short: 'Signaler',
    now: 'du kan granska ett meddelande kritiskt och peka ut signalerna som avslöjar en bluff.',
    disc: 'Vilken signal är svårast att se när meddelandet kommer från någon du känner?' },
  { id: 'flow', max: 4, start: startFlow, short: 'Klicket',
    now: 'du kan förklara hur en bluff går till steg för steg – och var kedjan går att bryta.',
    disc: 'Vem tjänar pengar i varje kedja – och vem tar risken?' },
  { id: 'rules', max: 8, start: startRules, short: 'Regler',
    now: 'du kan reglerna som skyddar koder, kort, konton och BankID när du använder tekniken.',
    disc: 'Vilken regel tror du flest i din ålder bryter mot – och varför?' },
  { id: 'after', max: 4, start: startAfter, short: 'Efteråt',
    now: 'du vet vad du gör om du blivit lurad, i vilken ordning, och vem som kan hjälpa.',
    disc: 'Varför skäms många som blivit lurade? Vad skulle göra det lättare att berätta?' },
  { id: 'build', max: 5, start: startBuild, short: 'Verkstan',
    now: 'du vet hur ett bluffmeddelande är byggt – och att begäran om pengar, kod eller konto alltid avslöjar det.',
    disc: 'Om bedragare kan skriva felfritt med AI – vilka signaler går ändå inte att gömma?' },
  { id: 'quiz', max: 8, start: startQuiz, short: 'Slutkollen',
    now: 'du kan förklara bedrägerier, penningmålvakter och dina rättigheter när du handlar.',
    disc: 'Vems ansvar är det att stoppa bluffar – ditt, bankens, plattformens eller statens?' },
];
const G = game({ id: 'bluffkollen', stations: STATIONS });
const totalMax = STATIONS.reduce((a, s) => a + s.max, 0);

// ---------- shared pieces ----------
// progress row: ✓ / ✗ per task (symbols, not only colour) and the streak
function prog(res, n, label) {
  let streak = 0; for (let i = res.length - 1; i >= 0 && res[i]; i--) streak++;
  const cells = Array.from({ length: n }, (_, i) => i < res.length ? `<span class="pc ${res[i] ? 'y' : 'n'}">${res[i] ? '✓' : '✗'}</span>` : '<span class="pc"></span>').join('');
  return `<div class="prog" aria-label="${res.filter(Boolean).length} rätt av ${res.length} hittills">${cells}${label ? `<span class="again">${label}</span>` : ''}${streak >= 3 ? `<span class="streak">🔥 ${streak} i rad</span>` : ''}</div>`;
}
function count(sid, i, n) { $(sid + '-count').textContent = i < n ? `${i + 1}/${n}` : 'repris'; }
function toTop() { window.scrollTo(0, 0); }
function nextBtn(el, text, fn) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'primary next'; b.textContent = text;
  b.addEventListener('click', fn); el.append(b); b.focus({ preventScroll: true });
}
// the end of a station: "Bluffradar x/y", what you can now, a question to discuss
function end(sid, got) {
  const st = STATIONS.find((s) => s.id === sid); const body = $(sid + '-body');
  $(sid + '-count').textContent = '';
  body.innerHTML = '<div class="result" id="' + sid + '-res"></div>';
  const done = got / st.max >= 0.8;
  const stars = { ...G.store.get('stars', {}) }; stars[sid] = Math.max(stars[sid] || 0, got);
  const tot = Object.values(stars).reduce((a, b) => a + b, 0);
  G.finish(sid, got, st.max, $(sid + '-res'),
    `<span class="sub">rätt på första försöket</span>
    <p class="mastery">${done ? '✓ Stationen är klar (minst 80 %).' : `Nå ${Math.ceil(st.max * 0.8)}/${st.max} för att klara stationen – uppgifterna blandas varje gång.`}</p>
    <p class="now"><b>Det här kan du nu:</b> ${st.now}</p>
    <p class="disc">💬 <b>Diskutera:</b> ${st.disc}</p>
    ${sid === 'quiz' ? `<p class="now"><b>Din bluffradar totalt: ${tot}/${totalMax}</b> – summan av ditt bästa resultat på varje station.</p>` : ''}`);
  const b = $(sid + '-res').querySelector('.done b'); if (b) b.textContent = `Bluffradar ${got}/${st.max}`;
  toTop();
}

// a message as a phone card. Chips are buttons when the reader may tap them.
const segsOf = (m) => [m.from, ...m.parts.map((p) => (Array.isArray(p) ? p : [p, null]))];
function msgHtml(m, mode) {
  const segs = segsOf(m);
  const chip = (i) => {
    const [t, f] = segs[i];
    if (mode === 'tap') return `<button type="button" class="seg" data-i="${i}" aria-pressed="false">${esc(t)}</button>`;
    if (mode === 'show' && f) return `<span class="seg show">${esc(t)}<small class="tag">⚑ ${esc(flagName(f))}</small></span>`;
    return `<span class="seg plain">${esc(t)}</span>`;
  };
  return `<div class="phone ch-${m.ch}">
    <div class="ph-head"><span class="ph-ch">${CHANNELS[m.ch]}${m.time ? ' · ' + m.time : ''}</span><div class="ph-from">${chip(0)}</div>${m.sub ? `<div class="ph-sub">Ämne: ${esc(m.sub)}</div>` : ''}</div>
    <div class="bubble">${segs.slice(1).map((_, k) => chip(k + 1)).join(' ')}</div></div>`;
}
function flagList(flags) {
  return `<ul class="flags">${[...new Set(flags)].map((f) => `<li><b>⚑ ${esc(flagName(f))}</b> – ${esc(FLAGS[f][1])}</li>`).join('')}</ul>`;
}

// ---------- Station 1: tap the red flags, then decide ----------
function startSignal() {
  const sid = 'signal'; const body = $('signal-body'); const N = 5;
  $('signal-count').textContent = 'exempel';
  const ex = segsOf(EXAMPLE).map((s) => s[1]).filter(Boolean);
  body.innerHTML = `<p class="task">Så här kan en bluff se ut. Varje markerad fras är en <b>varningssignal</b>:</p>
    <p class="ctx">${esc(EXAMPLE.ctx)}</p>${msgHtml(EXAMPLE, 'show')}${flagList(ex)}
    <p class="task">Nu är det din tur: tryck på fraserna du tycker är signaler – avsändaren också. Bestäm sedan: <b>bluff</b> eller <b>äkta</b>? Alla meddelanden är inte bluffar.</p>`;
  nextBtn(body, `Börja – ${N} meddelanden`, play);

  function play() {
    const nG = 1 + (Math.random() < 0.4 ? 1 : 0);
    const items = shuffle([...pick(MSGS.filter((m) => !m.scam), nG), ...pick(MSGS.filter((m) => m.scam), N - nG)]).map((m) => ({ m, scored: true }));
    const res = []; let i = 0; let got = 0;
    show();
    function show() {
      if (i >= items.length) { end(sid, got); return; }
      const { m, scored } = items[i]; const segs = segsOf(m); let hinted = false;
      count(sid, scored ? res.length : N, N); toTop();
      body.innerHTML = `${prog(res, N, scored ? '' : 'Ett till försök med det här')}<p class="ctx">${esc(m.ctx)}</p>${msgHtml(m, 'tap')}
        <p class="fine">Tryck på det som är varningssignaler (tryck igen för att ångra). Sedan: bluff eller äkta?</p>
        <div class="row verdict"><button class="primary" type="button" data-v="bluff">⚠ Bluff</button><button class="secondary" type="button" data-v="akta">✓ Verkar äkta</button><button class="ghost" type="button" id="signal-hint">Ledtråd</button></div>
        <div class="fb" id="signal-fb" aria-live="polite"></div>`;
      const chips = [...body.querySelectorAll('.seg')];
      chips.forEach((c) => c.addEventListener('click', () => { if (c.disabled) return; c.setAttribute('aria-pressed', String(c.getAttribute('aria-pressed') !== 'true')); }));
      $('signal-hint').addEventListener('click', () => {
        if (hinted) return; hinted = true; G.sk('hint');
        const miss = chips.find((c) => segs[c.dataset.i][1] && c.getAttribute('aria-pressed') !== 'true');
        if (miss) { miss.setAttribute('aria-pressed', 'true'); miss.classList.add('hinted'); $('signal-fb').className = 'fb'; $('signal-fb').innerHTML = `Ledtråd: titta på <b>"${esc(segs[miss.dataset.i][0])}"</b> – ${esc(lc(flagName(segs[miss.dataset.i][1])))}.`; }
        else $('signal-fb').innerHTML = 'Ledtråd: vill meddelandet att du betalar, klickar på en länk eller lämnar ut något? Om inte – kanske är det äkta.';
      });
      body.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => judge(b.dataset.v)));

      function judge(v) {
        body.querySelector('.verdict').hidden = true;
        const flagged = chips.filter((c) => segs[c.dataset.i][1]);
        const sel = chips.filter((c) => c.getAttribute('aria-pressed') === 'true');
        const hits = flagged.filter((c) => sel.includes(c)); const miss = flagged.filter((c) => !sel.includes(c)); const fp = sel.filter((c) => !flagged.includes(c));
        for (const c of chips) {
          c.disabled = true; const f = segs[c.dataset.i][1];
          if (f) { c.classList.add(sel.includes(c) ? 'hit' : 'miss'); c.insertAdjacentHTML('beforeend', `<small class="tag">${sel.includes(c) ? '✓ hittad:' : '⚠ missad:'} ${esc(flagName(f))}</small>`); }
          else if (sel.includes(c)) { c.classList.add('fp'); c.insertAdjacentHTML('beforeend', '<small class="tag">✗ ingen signal</small>'); }
        }
        const ok = m.scam ? v === 'bluff' && hits.length >= Math.max(1, flagged.length - 1) && fp.length <= 1 : v === 'akta' && fp.length <= 1;
        let html;
        if (ok) html = `✓ Rätt! ${m.scam ? `Det är en bluff, och du hittade ${hits.length} av ${flagged.length} signaler.` : 'Det här är ett äkta meddelande.'} ${esc(m.note || '')}`;
        else {
          const why = [];
          if (m.scam && v !== 'bluff') why.push('Det här är en bluff.');
          if (!m.scam && v !== 'akta') why.push('Det här är faktiskt äkta – inget att betala, ingen länk, ingen kod.');
          if (m.scam && miss.length) why.push(`Du missade: ${miss.map((c) => lc(flagName(segs[c.dataset.i][1]))).join(', ')}.`);
          if (fp.length > 1 || (!m.scam && fp.length)) why.push(`${fp.map((c) => `"${segs[c.dataset.i][0]}"`).join(', ')} är ${fp.length > 1 ? 'inga signaler' : 'ingen signal'} – ${m.scam ? 'det är vanlig text runt bluffen' : 'det är vanligt innehåll'}.`);
          html = `✗ Inte riktigt. ${esc(why.join(' '))} ${esc(m.note || '')}`;
        }
        if (m.scam) html += `<p class="so">Så här ligger det till:</p>${flagList(flagged.map((c) => segs[c.dataset.i][1]))}`;
        G.feedback($('signal-fb'), ok, html);
        if (scored) { res.push(ok); if (ok) got++; if (!ok) items.push({ m, scored: false }); }
        nextBtn($('signal-fb'), i + 1 < items.length ? 'Nästa meddelande' : 'Se resultatet', () => { i++; show(); });
      }
    }
  }
}

// ---------- Station 2: what happens if you click – a walk-through, then chains to put in order ----------
function viewHtml(v) {
  if (v.kind === 'msg') return msgHtml({ ch: v.ch, from: [v.from, null], parts: v.parts }, 'plain');
  return `<div class="page">${v.url.includes('.') ? `<div class="url">🔒 ${esc(v.url)}</div>` : `<div class="url app">${esc(v.url)}</div>`}
    <b class="ptitle">${esc(v.title)}</b>${v.rows.map((r) => (v.form ? `<div class="field">${esc(r)}<span aria-hidden="true"></span></div>` : `<p>${esc(r)}</p>`)).join('')}
    <span class="pbtn">${esc(v.btn)}</span></div>`;
}
function startFlow() {
  const sid = 'flow'; const body = $('flow-body'); const N = 4;
  picker();
  function picker() {
    $('flow-count').textContent = 'utforska'; toTop();
    body.innerHTML = `<p class="task">Välj en bluff och följ den steg för steg. <b>Gissa först</b> vad som händer – sedan ser du det.</p>
      <div class="sims">${SIMS.map((s, k) => `<button class="station sim" type="button" data-k="${k}"><span class="emoji" aria-hidden="true">${s.emoji}</span><b>${esc(s.name)}</b></button>`).join('')}</div>
      <p class="fine">Sedan väntar utmaningen: ${N} bluffar vars steg du ska sätta i rätt ordning.</p>`;
    body.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => sim(SIMS[b.dataset.k])));
    nextBtn(body, 'Till utmaningen →', challenge);
  }
  function sim(s) {
    let k = 0; const gains = [];
    step();
    function step() {
      const st = s.steps[k]; toTop();
      body.innerHTML = `<p class="task"><b>${esc(s.name)}</b> – steg ${k + 1} av ${s.steps.length}</p>
        <div class="simgrid"><div>${viewHtml(st.view)}</div><div class="gains"><b>Bedragaren har nu:</b><ul>${gains.length ? gains.map((g) => `<li>${esc(g)}</li>`).join('') : '<li class="none">ingenting än</li>'}</ul></div></div>
        <p class="question">${esc(st.q)}</p><div class="choices" id="flow-opts"></div><div class="fb" id="flow-fb" aria-live="polite"></div>`;
      const box = $('flow-opts');
      for (const [t, ok, why] of shuffle(st.opts)) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = t; box.append(b);
        b.addEventListener('click', () => {
          box.querySelectorAll('button').forEach((x) => { x.disabled = true; });
          const right = st.opts.find((o) => o[1]);
          b.classList.add(ok ? 'right' : 'wrong'); b.prepend(ok ? '✓ ' : '✗ ');
          if (!ok) { const rb = [...box.querySelectorAll('button')].find((x) => x.textContent === right[0]); rb?.classList.add('right'); rb?.prepend('✓ '); }
          G.feedback($('flow-fb'), ok, ok ? `✓ Ja. ${esc(why)}` : `✗ Inte så. ${esc(why)} <br>Det som händer: <b>${esc(right[0])}</b>. ${esc(right[2])}`);
          gains.push(st.gain);
          $('flow-fb').insertAdjacentHTML('beforeend', `<p class="gain">➜ Bedragaren får: <b>${esc(st.gain)}</b></p>`);
          nextBtn($('flow-fb'), k + 1 < s.steps.length ? 'Nästa steg' : 'Hur slutar det?', () => { k++; if (k < s.steps.length) step(); else outro(); });
        });
      }
      function outro() {
        toTop();
        body.innerHTML = `<p class="task"><b>${esc(s.name)}</b> – så slutar det</p>
          <div class="gains"><b>Bedragaren fick:</b><ul>${gains.map((g) => `<li>${esc(g)}</li>`).join('')}</ul></div>
          <p class="task">${esc(s.end)}</p><p class="stop">🛑 ${esc(s.stop)}</p>
          <div class="row"><button class="secondary" type="button" id="flow-other">Följ en annan bluff</button></div>`;
        $('flow-other').addEventListener('click', picker);
        nextBtn(body.querySelector('.row'), 'Till utmaningen →', challenge);
      }
    }
  }
  function challenge() {
    const items = pick(CHAINS, N).map((c) => ({ c, scored: true })); const res = []; let i = 0; let got = 0;
    show();
    function show() {
      if (i >= items.length) { end(sid, got); return; }
      const { c, scored } = items[i]; const order = []; const cards = shuffle(c.steps.map((_, k) => k)); let hinted = false;
      count(sid, scored ? res.length : N, N); toTop();
      body.innerHTML = `${prog(res, N, scored ? '' : 'Ett till försök med den här')}<p class="task"><b>${esc(c.name)}</b>: sätt stegen i ordning, från början till slut. Tryck på ett kort för att lägga det på nästa plats.</p>
        <ol class="slots" id="flow-slots"></ol><div class="pool" id="flow-pool"></div>
        <div class="row"><button class="primary" type="button" id="flow-check" disabled>Kolla ordningen</button><button class="ghost" type="button" id="flow-hint">Ledtråd</button></div>
        <div class="fb" id="flow-fb" aria-live="polite"></div>`;
      const draw = () => {
        $('flow-slots').innerHTML = c.steps.map((_, k) => (order[k] != null ? `<li><button type="button" class="slot full" data-k="${k}" aria-label="Plats ${k + 1}: ${esc(c.steps[order[k]])}. Tryck för att ta bort.">${esc(c.steps[order[k]])}<span aria-hidden="true">✕</span></button></li>` : `<li><span class="slot empty">Steg ${k + 1}</span></li>`)).join('');
        $('flow-pool').innerHTML = cards.filter((k) => !order.includes(k)).map((k) => `<button type="button" class="card" data-s="${k}">${esc(c.steps[k])}</button>`).join('');
        $('flow-check').disabled = order.filter((x) => x != null).length < c.steps.length;
        $('flow-slots').querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { order[b.dataset.k] = null; compact(); draw(); }));
        $('flow-pool').querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => { order.push(+b.dataset.s); compact(); draw(); $('flow-pool').querySelector('button')?.focus(); }));
      };
      const compact = () => { const o = order.filter((x) => x != null); order.length = 0; order.push(...o); };
      draw();
      $('flow-hint').addEventListener('click', () => {
        if (hinted) return; hinted = true; G.sk('hint');
        const k = order.findIndex((x, p) => x !== p); const pos = k < 0 ? order.length : k;
        if (pos >= c.steps.length) return;
        const rest = order.filter((x, p) => p < pos); rest.push(pos); order.length = 0; order.push(...rest); draw();
        $('flow-fb').className = 'fb'; $('flow-fb').textContent = `Ledtråd: steg ${pos + 1} är "${c.steps[pos]}". Fråga dig vad som måste hända före vad.`;
      });
      $('flow-check').addEventListener('click', () => {
        const ok = order.every((x, p) => x === p);
        $('flow-check').parentElement.hidden = true;
        $('flow-pool').innerHTML = ''; $('flow-slots').querySelectorAll('button').forEach((b) => { b.disabled = true; });
        const stop = `<p class="stop">🛑 Här bryter du kedjan: steg ${c.stop + 1} – "${esc(c.steps[c.stop])}". Gör inte det, så tar det slut där.</p>`;
        if (ok) G.feedback($('flow-fb'), true, `✓ Rätt ordning! ${stop}`);
        else G.feedback($('flow-fb'), false, `✗ Inte riktigt. Så här går det till:<ol class="fix">${c.steps.map((t, p) => `<li>${order[p] === p ? '✓' : '✗'} ${esc(t)}</li>`).join('')}</ol>Tänk: varje steg kräver att det förra har hänt. ${stop}`);
        if (scored) { res.push(ok); if (ok) got++; else items.push({ c, scored: false }); }
        nextBtn($('flow-fb'), i + 1 < items.length ? 'Nästa bluff' : 'Se resultatet', () => { i++; show(); });
      });
    }
  }
}

// ---------- Station 3: the rules – drag (or tap) each card to "do it" or "never" ----------
function startRules() {
  const sid = 'rules'; const body = $('rules-body'); const N = 8;
  const items = pick(RULES, N).map((r) => ({ r, scored: true })); const res = []; let i = 0; let got = 0;
  show();
  function show() {
    if (i >= items.length) { end(sid, got); return; }
    const { r, scored } = items[i]; const [text, okToDo, why] = r; let done = false;
    count(sid, scored ? res.length : N, N); toTop();
    body.innerHTML = `${prog(res, N, scored ? '' : 'En gång till')}<p class="fine">Dra kortet till ett fack – eller tryck på facket.</p>
      <div class="sorter"><div class="rcard" id="rules-card" role="group" aria-label="${esc(text)}"><span class="grip" aria-hidden="true">⠿</span>${esc(text)}</div>
      <div class="bins"><button type="button" class="bin yes" data-ok="1">✓ Gör det</button><button type="button" class="bin no" data-ok="0">✗ Gör det aldrig</button></div></div>
      <div class="fb" id="rules-fb" aria-live="polite"></div>`;
    const card = $('rules-card');
    body.querySelectorAll('.bin').forEach((b) => b.addEventListener('click', () => answer(b.dataset.ok === '1', b)));
    let sx = 0; let sy = 0; let dragging = false;
    card.addEventListener('pointerdown', (e) => { if (done) return; dragging = true; sx = e.clientX; sy = e.clientY; card.setPointerCapture(e.pointerId); card.classList.add('lift'); });
    card.addEventListener('pointermove', (e) => {
      if (!dragging) return; card.style.transform = `translate(${e.clientX - sx}px, ${e.clientY - sy}px) rotate(${(e.clientX - sx) / 40}deg)`;
      const over = binAt(e.clientX, e.clientY); body.querySelectorAll('.bin').forEach((b) => b.classList.toggle('over', b === over));
    });
    const drop = (e) => {
      if (!dragging) return; dragging = false; card.classList.remove('lift'); card.style.transform = '';
      body.querySelectorAll('.bin').forEach((b) => b.classList.remove('over'));
      const over = binAt(e.clientX, e.clientY); if (over) answer(over.dataset.ok === '1', over);
    };
    card.addEventListener('pointerup', drop); card.addEventListener('pointercancel', drop);
    function binAt(x, y) { return [...body.querySelectorAll('.bin')].find((b) => { const q = b.getBoundingClientRect(); return x >= q.left && x <= q.right && y >= q.top && y <= q.bottom; }); }
    function answer(said, bin) {
      if (done) return; done = true; const ok = said === okToDo;
      body.querySelectorAll('.bin').forEach((b) => { b.disabled = true; });
      bin.classList.add(ok ? 'right' : 'wrong'); card.classList.add(ok ? 'right' : 'wrong');
      card.insertAdjacentHTML('beforeend', `<small class="tag">${okToDo ? '✓ Gör det' : '✗ Gör det aldrig'}</small>`);
      G.feedback($('rules-fb'), ok, ok ? `✓ Rätt. ${esc(why)}` : `✗ Nej – ${okToDo ? 'det här är tvärtom klokt' : 'det här ska du aldrig göra'}. ${esc(why)}`);
      if (scored) { res.push(ok); if (ok) got++; else items.push({ r, scored: false }); }
      nextBtn($('rules-fb'), i + 1 < items.length ? 'Nästa kort' : 'Se resultatet', () => { i++; show(); });
    }
  }
}

// ---------- Station 4: what to do afterwards – choose the actions, then which comes first ----------
const FIRST_WHY = {
  bank: 'Varje minut kan bedragaren använda kortet eller kontot. Stoppa det först.',
  losen: 'Ta tillbaka kontot innan det används mot fler.',
  vuxen: 'Du ska inte reda ut det här ensam. En vuxen hjälper dig kontakta banken och polisen – och att föra vidare pengarna är det som är brottet.',
  spara: 'Bevisen kan försvinna när kontot eller chatten raderas. Spara dem, sedan anmäler du.',
  blockera: 'Inget har hänt än – se till att det stannar så.',
  ringkompis: 'Kolla på en annan väg om kompisens konto är kapat, innan du gör något mer.',
};
function startAfter() {
  const sid = 'after'; const body = $('after-body'); const N = 4;
  const items = pick(AFTER, N).map((a) => ({ a, scored: true })); const res = []; let i = 0; let got = 0;
  show();
  function show() {
    if (i >= items.length) { end(sid, got); return; }
    const { a, scored } = items[i]; let hinted = false;
    count(sid, scored ? res.length : N, N); toTop();
    const opts = shuffle([...a.right, ...a.wrong]);
    body.innerHTML = `${prog(res, N, scored ? '' : 'En gång till')}<p class="question">${esc(a.s)}</p>
      <p class="fine">Välj allt du ska göra – <b>${a.right.length} saker</b>. Tryck igen för att ångra.</p>
      <div class="opts" id="after-opts">${opts.map((o) => `<button type="button" class="opt" data-o="${o}" aria-pressed="false">${esc(ACTIONS[o])}</button>`).join('')}</div>
      <div class="row"><button class="primary" type="button" id="after-check">Klart</button><button class="ghost" type="button" id="after-hint">Ledtråd</button></div>
      <div class="fb" id="after-fb" aria-live="polite"></div><div id="after-two"></div>`;
    const bs = [...body.querySelectorAll('.opt')];
    bs.forEach((b) => b.addEventListener('click', () => { if (!b.disabled) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); }));
    $('after-hint').addEventListener('click', () => {
      if (hinted) return; hinted = true; G.sk('hint');
      const w = bs.find((b) => a.wrong.includes(b.dataset.o) && b.getAttribute('aria-pressed') !== 'true') || bs.find((b) => a.wrong.includes(b.dataset.o));
      w.disabled = true; w.classList.add('struck'); w.insertAdjacentHTML('beforeend', '<small class="tag">✗ inte det här</small>');
      $('after-fb').className = 'fb'; $('after-fb').textContent = 'Ledtråd: ett av fel-alternativen är struket. Fråga dig: stoppar det skadan, eller gör det den större?';
    });
    $('after-check').addEventListener('click', () => {
      $('after-check').parentElement.hidden = true;
      const sel = bs.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.o);
      const pickOk = sel.length === a.right.length && a.right.every((o) => sel.includes(o));
      const notes = [];
      for (const b of bs) {
        const o = b.dataset.o; const r = a.right.includes(o); const s = sel.includes(o); b.disabled = true;
        if (r && s) { b.classList.add('right'); b.insertAdjacentHTML('beforeend', '<small class="tag">✓ ja</small>'); }
        else if (r) { b.classList.add('missed'); b.insertAdjacentHTML('beforeend', '<small class="tag">⚠ glömde du</small>'); }
        else if (s) { b.classList.add('wrong'); b.insertAdjacentHTML('beforeend', '<small class="tag">✗ nej</small>'); notes.push(`<li><b>${esc(ACTIONS[o])}</b> – ${esc(WRONG_WHY[o])}</li>`); }
      }
      const missed = a.right.filter((o) => !sel.includes(o));
      G.feedback($('after-fb'), pickOk, pickOk ? '✓ Rätt val.' : `✗ Inte riktigt.${missed.length ? ` Du glömde: ${missed.map((o) => lc(ACTIONS[o])).join('; ')}.` : ''}${notes.length ? `<ul class="flags">${notes.join('')}</ul>` : ''}`);
      // part two: which first?
      $('after-two').insertAdjacentHTML('beforeend', `<p class="question first">Vilket gör du <b>först</b>?</p><div class="choices" id="after-first"></div><div id="after-fb2" class="fb" aria-live="polite"></div>`);
      let tries = 0;
      for (const o of shuffle(a.right)) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = ACTIONS[o]; $('after-first').append(b);
        b.addEventListener('click', () => {
          if (b.disabled) return; tries++;
          if (o === a.first) {
            $('after-first').querySelectorAll('button').forEach((x) => { x.disabled = true; }); b.classList.add('right'); b.prepend('✓ ');
            const ok = pickOk && tries === 1;
            G.feedback($('after-fb2'), true, `✓ ${esc(FIRST_WHY[a.first])}`);
            if (scored) { res.push(ok); if (ok) got++; else items.push({ a, scored: false }); }
            nextBtn($('after-fb2'), i + 1 < items.length ? 'Nästa' : 'Se resultatet', () => { i++; show(); });
          } else { b.disabled = true; b.classList.add('wrong'); b.prepend('✗ '); G.sk('hint'); G.feedback($('after-fb2'), false, `✗ Det är viktigt, men inte först. Vad stoppar skadan snabbast? Prova igen.`); }
        });
      }
    });
  }
}

// ---------- Station 5: the workshop – build a message, see what a careful reader would catch ----------
function startBuild() {
  const sid = 'build'; const body = $('build-body'); const N = 5;
  const sel = Object.fromEntries(SLOTS.map((s) => [s.id, 0]));
  const flagsOf = () => { const out = []; for (const s of SLOTS) for (const f of s.opts[sel[s.id]][1]) out.push([f, s.opts[sel[s.id]][0]]); return out; };
  const flagSet = () => new Set(flagsOf().map((x) => x[0]));
  explore();

  function builder(goalHtml) {
    return `${goalHtml || ''}<div class="buildgrid"><div class="slotsbox" id="build-slots">${SLOTS.map((s) => `<fieldset class="slot-row"><legend>${esc(s.label)}</legend><div class="row">${s.opts.map((o, k) => `<button type="button" class="pickopt" data-s="${s.id}" data-k="${k}" aria-pressed="${sel[s.id] === k}">${esc(o[0])}</button>`).join('')}</div></fieldset>`).join('')}</div>
      <div class="preview"><div id="build-phone"></div><div class="radar-list" id="build-radar"></div></div></div>
      <div class="buildbar"><p id="build-sum" aria-live="polite"></p><div class="row" id="build-actions"></div><div class="fb" id="build-fb" aria-live="polite"></div></div>`;
  }
  function wire(after) {
    body.querySelectorAll('.pickopt').forEach((b) => b.addEventListener('click', () => {
      if (b.disabled) return; sel[b.dataset.s] = +b.dataset.k;
      body.querySelectorAll(`.pickopt[data-s="${b.dataset.s}"]`).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      paint(); after?.();
    }));
    paint();
  }
  function paint() {
    const parts = SLOTS.slice(1).map((s) => { const [t, f] = s.opts[sel[s.id]]; return f.length ? [t, f[0]] : t; });
    const from = SLOTS[0].opts[sel.from];
    $('build-phone').innerHTML = msgHtml({ ch: 'sms', time: 'nu', from: [from[0], from[1][0] || null], parts }, 'show');
    const fl = flagsOf();
    const fs = [...new Set(fl.map((x) => x[0]))];
    $('build-sum').innerHTML = `${body.querySelector('.goal') ? `<span class="bargoal">🎯 ${esc(body.querySelector('.goal').textContent.replace(/^🎯\s*Uppdrag \d+:\s*/, ''))}</span>` : ''}📡 <b>${fs.length} ${fs.length === 1 ? 'signal' : 'signaler'}</b>${fs.length ? ': ' + esc(fs.map((f) => lc(flagName(f))).join(', ')) : ' – ser äkta ut'}`;
    $('build-radar').innerHTML = `<b>📡 Läsarens radar: ${new Set(fl.map((x) => x[0])).size} ${new Set(fl.map((x) => x[0])).size === 1 ? 'signal' : 'signaler'}</b>${fl.length ? `<ul>${fl.map(([f, t]) => `<li>⚑ ${esc(flagName(f))} – "${esc(t)}"</li>`).join('')}</ul>` : '<p>Inga signaler – det ser ut som ett vanligt besked.</p>'}`;
  }
  function explore() {
    $('build-count').textContent = 'bygg fritt'; toTop();
    SLOTS.forEach((s) => { sel[s.id] = 0; });
    body.innerHTML = `<p class="task">Bygg ett sms av delarna. <b>Läsarens radar</b> visar vilka signaler en uppmärksam läsare skulle se. Prova: hur får du radarn att slå ut – och hur ser ett äkta besked ut?</p>${builder()}`;
    wire();
    nextBtn($('build-actions'), `Starta uppdragen (${N})`, challenge);
  }
  function challenge() {
    const goals = pick(GOALS, N); const res = []; let i = 0; let got = 0;
    show();
    function show() {
      if (i >= goals.length) { end(sid, got); return; }
      const g = goals[i]; let first = true; let hinted = false;
      SLOTS.forEach((s) => { sel[s.id] = Math.floor(Math.random() * s.opts.length); });
      count(sid, res.length, N); toTop();
      body.innerHTML = builder(`${prog(res, N)}<p class="goal">🎯 <b>Uppdrag ${i + 1}:</b> ${esc(g.t)}</p>`);
      $('build-actions').innerHTML = '<button class="primary" type="button" id="build-check">Kolla</button><button class="ghost" type="button" id="build-hint">Ledtråd</button>';
      wire(() => { if ($('build-fb').classList.contains('no')) { $('build-fb').className = 'fb'; $('build-fb').textContent = ''; } });
      $('build-hint').addEventListener('click', () => {
        if (hinted) return; hinted = true; G.sk('hint');
        const need = (g.need || []).map((f) => lc(flagName(f)));
        $('build-fb').className = 'fb';
        $('build-fb').textContent = `Ledtråd: ${need.length ? `du behöver ${need.join(', ')}` : 'titta på radarn'}${g.exact != null ? ` – och exakt ${g.exact} signaler totalt` : ''}${g.max != null ? ` – högst ${g.max} signaler totalt` : ''}${g.min != null ? ` – minst ${g.min} signaler` : ''}. Välj delar utan ⚑ för att ta bort signaler.`;
      });
      $('build-check').addEventListener('click', () => {
        const fs = flagSet(); const errs = [];
        for (const f of g.need || []) if (!fs.has(f)) errs.push(`det saknas ${lc(flagName(f))}`);
        for (const f of g.not || []) if (fs.has(f)) errs.push(`${lc(flagName(f))} ska inte vara med`);
        if (g.exact != null && fs.size !== g.exact) errs.push(`det har ${fs.size} signaler, uppdraget vill ha exakt ${g.exact}`);
        if (g.max != null && fs.size > g.max) errs.push(`det har ${fs.size} signaler, högst ${g.max} är tillåtet`);
        if (g.min != null && fs.size < g.min) errs.push(`det har ${fs.size} signaler, minst ${g.min} behövs`);
        if (g.from != null && sel.from !== g.from) errs.push(`avsändaren ska vara ${SLOTS[0].opts[g.from][0]}`);
        if (g.caseIs != null && sel.case !== g.caseIs) errs.push(`ärendet ska vara "${SLOTS[2].opts[g.caseIs][0]}"`);
        if (!errs.length) {
          if (first) { got++; res.push(true); } else res.push(false);
          body.querySelectorAll('.pickopt').forEach((b) => { b.disabled = true; }); $('build-actions').hidden = true;
          G.feedback($('build-fb'), true, `✓ Uppdraget klart! ${esc(g.learn)}`);
          nextBtn($('build-fb'), i + 1 < goals.length ? 'Nästa uppdrag' : 'Se resultatet', () => { i++; show(); });
        } else { first = false; G.sk('hint'); G.feedback($('build-fb'), false, `✗ Inte än: ${esc(errs.join('; '))}. Ändra en del och kolla igen.`); }
      });
    }
  }
}

// ---------- Station 6: the final quiz – an explanation of THIS mistake, missed questions come back ----------
function startQuiz() {
  const sid = 'quiz'; const body = $('quiz-body'); const N = 8;
  const items = pick(QUIZ, N).map((q) => ({ q, scored: true })); const res = []; let i = 0; let got = 0;
  show();
  function show() {
    if (i >= items.length) { end(sid, got); return; }
    const { q, scored } = items[i]; let missed = false;
    count(sid, scored ? res.length : N, N); toTop();
    body.innerHTML = `${prog(res, N, scored ? '' : 'Den här igen')}<p class="question">${esc(q.q)}</p><div class="choices" id="quiz-ch"></div><div class="fb" id="quiz-fb" aria-live="polite"></div>`;
    const answers = shuffle([[q.a, null], ...q.w]);
    for (const [t, whyWrong] of answers) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t; $('quiz-ch').append(b);
      b.addEventListener('click', () => {
        if (b.disabled) return;
        if (whyWrong == null) {
          $('quiz-ch').querySelectorAll('button').forEach((x) => { x.disabled = true; }); b.classList.add('right'); b.prepend('✓ ');
          G.feedback($('quiz-fb'), true, `✓ Rätt! ${esc(q.why)}`);
          if (scored) { res.push(!missed); if (!missed) got++; else items.push({ q, scored: false }); }
          nextBtn($('quiz-fb'), i + 1 < items.length ? 'Nästa fråga' : 'Se resultatet', () => { i++; show(); });
        } else { missed = true; b.disabled = true; b.classList.add('wrong'); b.prepend('✗ '); G.sk('hint'); G.feedback($('quiz-fb'), false, `✗ ${esc(whyWrong)} Prova igen.`); }
      });
    }
  }
}

// ---------- the home screen: the bluff radar ----------
function radarSvg(vals, labels) {
  const N = vals.length; const cx = 160; const cy = 128; const R = 88;
  const pt = (k, r) => [cx + r * Math.sin((2 * Math.PI * k) / N), cy - r * Math.cos((2 * Math.PI * k) / N)];
  const poly = (r) => Array.from({ length: N }, (_, k) => pt(k, typeof r === 'function' ? r(k) : r).map((v) => v.toFixed(1)).join(',')).join(' ');
  const rings = [0.25, 0.5, 0.75, 1].map((f) => `<polygon points="${poly(R * f)}" class="ring"/>`).join('');
  const axes = labels.map((_, k) => { const [x, y] = pt(k, R); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" class="axis"/>`; }).join('');
  const txt = labels.map((l, k) => { const [x, y] = pt(k, R + 20); const a = Math.abs(x - cx) < 5 ? 'middle' : x > cx ? 'start' : 'end'; return `<text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="${a}">${esc(l)}</text>`; }).join('');
  const dots = vals.map((v, k) => { const [x, y] = pt(k, R * Math.max(v, 0.03)); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" class="dot"/>`; }).join('');
  return `<svg viewBox="0 0 320 256" class="radar" role="img" aria-label="Bluffradar per station">${rings}${axes}<polygon points="${poly((k) => R * Math.max(vals[k], 0.03))}" class="val"/>${dots}${txt}</svg>`;
}
function drawHome() {
  const stars = G.store.get('stars', {});
  const tot = STATIONS.reduce((a, s) => a + (stars[s.id] || 0), 0);
  $('radar-box').innerHTML = `${radarSvg(STATIONS.map((s) => (stars[s.id] || 0) / s.max), STATIONS.map((s) => s.short))}
    <div><b class="radar-total">Din bluffradar: ${tot}/${totalMax}</b><p class="fine">Ditt bästa resultat på varje station. Klar station = minst 80 %. ${tot === 0 ? 'Börja med "Hitta signalerna".' : ''}</p></div>`;
  for (const s of STATIONS) {
    const el = $('star-' + s.id); const v = stars[s.id] || 0;
    el.closest('.station').classList.toggle('mastered', v / s.max >= 0.8);
    if (v / s.max >= 0.8 && !el.textContent.includes('klar')) el.textContent += ' · klar ✓';
  }
}
$('lgr-list').innerHTML = LGR.map(([id, t]) => `<li><b>${id}</b> ${esc(t)}</li>`).join('');
new MutationObserver(() => { if (!$('home').hidden) drawHome(); }).observe($('home'), { attributes: true, attributeFilter: ['hidden'] });
drawHome();
