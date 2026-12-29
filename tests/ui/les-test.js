const out = [];
const t = (label, ok, extra) => out.push((ok ? 'PASS ' : 'FAIL ') + '[' + window.__scn + '] ' + label + (ok || !extra ? '' : '   [' + extra + ']'));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function tourCheck(id, first){
  // the quick tour on this page: a click-through guide (tour.js), opening on its first step and closing with Esc
  const b = document.querySelector('[data-tour="' + id + '"]');
  t('a quick tour button (' + id + ')', !!b && !!b.getAttribute('data-guide'));
  if (!b) return;
  b.click(); await sleep(80);
  const pop = document.querySelector('.guide-pop');
  t('the tour opens on its first step: ' + first, !!pop && pop.querySelector('h2').textContent === first, pop ? pop.querySelector('h2').textContent : 'none');
  pop && pop.querySelector('.g-n').click(); await sleep(40);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(20);
  t('Esc closes the tour; its button leaves the page and focus goes to Help', !document.querySelector('.guide-pop, .guide-hole') && b.getClientRects().length === 0 && document.activeElement && document.activeElement.hasAttribute('data-help-anchor'), document.activeElement && document.activeElement.outerHTML.slice(0, 80));
}
const $ = (id) => document.getElementById(id);
const all = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

// The flagship course's richer blocks and the course outline, lesson by lesson.
async function blockTests(){
  const lesson = Number(new URLSearchParams(location.search).get('lesson'));
  const types = all('#lessonBody [data-block]').map(b => b.dataset.block);
  const rail = $('lessonRail');
  if (/^discovery-/.test(new URLSearchParams(location.search).get('course') || '')) {
    const tl = all('.rail-tpl a', rail).map(a => a.getAttribute('href'));
    t('Put it to work: the discovery templates, opening in My Toolkits', tl.join() === '/my-tools?new=templates&pick=problem-statement,/my-tools?new=templates&pick=pilot-agreement', tl.join());
  }
  t('the course outline lists every lesson, with this one marked', all('.rail-list a', rail).length === 5 && rail.querySelector('[aria-current="page"]').getAttribute('href').endsWith('&lesson=' + lesson));
  if (lesson === 2){
    // the quick check: a wrong pick gets a red cross, the right answer a green tick
    const box = $('checkContainer').querySelector('.check-box');
    const opts = all('.check-option', box);
    t('quick-check answers start with an empty ring', opts.length > 1 && opts.every(o => o.querySelector('.check-mark') && !o.classList.contains('correct')));
    const right = opts.findIndex((o, i) => i === (window.CONTENT_OVERRIDES['discovery-novice'].lessons[1].checks || [window.CONTENT_OVERRIDES['discovery-novice'].lessons[1].check])[0].correct);
    const wrong = opts.findIndex((o, i) => i !== right);
    opts[wrong].click(); await sleep(30);
    t('a wrong pick shows a red cross, the right answer a green tick, and the feedback says "Not quite"', opts[wrong].classList.contains('incorrect') && /M7 7l10 10/.test(opts[wrong].querySelector('.check-mark').innerHTML) && opts[right].classList.contains('correct') && !!box.querySelector('.check-verdict.bad') && /Not quite/.test(box.querySelector('.check-feedback').textContent) && /your answer, incorrect/.test(opts[wrong].textContent));
  }
  if (lesson === 1){
    const layout = $('lessonLayout'), close = rail.querySelector('[data-rail="close"]');
    try { localStorage.removeItem('pa_rail_collapsed'); } catch (e) {}
    close.click(); await sleep(30);
    const mini = rail.querySelector('.rail-mini');
    t('the outline collapses to a slim strip: progress, and a dot per lesson linking to it', layout.classList.contains('rail-collapsed') && localStorage.getItem('pa_rail_collapsed') === '1' && all('.mini-list a', mini).length === 5 && /\/5$/.test(mini.querySelector('.mini-count').textContent) && mini.querySelector('[aria-current="page"]') && document.activeElement === rail.querySelector('[data-rail="open"]'));
    rail.querySelector('[data-rail="open"]').click(); await sleep(30);
    t('and opens again (remembered on this browser)', !layout.classList.contains('rail-collapsed') && localStorage.getItem('pa_rail_collapsed') === null && document.activeElement === rail.querySelector('[data-rail="close"]'));
  }
  t('the lesson line says where you are and how long it takes', new RegExp('Lesson ' + lesson + ' of 5').test($('lessonMeta').textContent) && /About \d+ min/.test($('lessonMeta').textContent), $('lessonMeta').textContent);
  t('the course name uses the dashboard\'s level names', /Limited Experience/.test($('courseTitle').textContent), $('courseTitle').textContent);
  t('every lesson opens with its story', types[0] === 'story');
  if (lesson === 1){
    const story = document.querySelector('[data-block="story"]');
    const hidden = () => all('.lb-beat', story).filter(b => b.hidden).length;
    t('the story pauses part way, with a button to continue', hidden() > 0 && !!story.querySelector('.lb-more'));
    story.querySelector('.lb-more').click(); await sleep(30);
    t('"What happens next?" shows the rest and moves focus to it', hidden() === 0 && !story.querySelector('.lb-more') && story.contains(document.activeElement));
    t('lesson 1 has the comparison, the statistic with its source and the sorting exercise', types.indexOf('compare') > -1 && /Pendo/.test(document.querySelector('[data-block="stat"]').textContent) && types.indexOf('sort') > -1);
    const sort = document.querySelector('[data-block="sort"]');
    const items = all('.lb-sort-item', sort);
    items[0].querySelector('[data-bucket="problem"]').click();   // wrong: bulk edit is a solution
    t('a wrong pick is marked, shows the right answer and explains why', items[0].classList.contains('is-wrong') && !!items[0].querySelector('.is-answer[data-bucket="solution"]') && /Not quite/.test(items[0].querySelector('.lb-sort-fb').textContent));
    t('an answered item cannot be changed', all('button', items[0]).every(b => b.disabled));
    items[1].querySelector('[data-bucket="problem"]').click();
    t('a right pick says so', items[1].classList.contains('is-right') && /^Right/.test(items[1].querySelector('.lb-sort-fb').textContent));
    items.slice(2).forEach(li => li.querySelector('.lb-chip').click());
    t('when every item is answered, the score appears', /^You got \d of 6\./.test(sort.querySelector('.lb-score').textContent), sort.querySelector('.lb-score').textContent);
  }
  if (lesson === 2){
    t('lesson 2 has personas for the user, the buyer and the one who can say no', all('.lb-persona').length === 3 && /Does the work/.test(document.querySelector('[data-block="personas"]').textContent));
    const sc = document.querySelector('[data-block="scenario"]');
    const choices = all('.lb-choice', sc);
    choices[1].click();
    t('a scenario choice shows its outcome', choices[1].getAttribute('aria-pressed') === 'true' && sc.querySelector('.lb-outcome').classList.contains('is-good') && /Strong move/.test(sc.querySelector('.lb-outcome').textContent));
    choices[0].click();
    t('other choices can be tried, and say why they are risky', choices[0].getAttribute('aria-pressed') === 'true' && choices[1].getAttribute('aria-pressed') === 'false' && sc.querySelector('.lb-outcome').classList.contains('is-bad'));
  }
  if (lesson === 3){
    const cv = document.querySelector('[data-block="curve"]');
    const input = cv.querySelector('input[type=range]');
    t('the curve starts at five people with the sweet-spot readout', input.value === '4' && /5 people.*84%/.test(cv.querySelector('.lb-readout').textContent), cv.querySelector('.lb-readout').textContent);
    input.value = '0'; input.dispatchEvent(new Event('input'));
    t('moving the slider moves the marker and changes the advice', /1 person.*31%/.test(cv.querySelector('.lb-readout').textContent) && /Too few/.test(cv.querySelector('.lb-readout').textContent));
    t('the chart has a data table for screen readers', cv.querySelectorAll('.lb-sr table tbody tr').length === 15);
    const mx = document.querySelector('[data-block="matrix"]');
    t('the competitor grid highlights the gap column and spells out each mark', mx.querySelectorAll('thead .is-gap').length === 1 && /Part payments/.test(mx.querySelector('thead .is-gap').textContent) && /Does not/.test(mx.querySelector('tbody td').textContent + mx.textContent));
    t('the page does not scroll sideways', document.documentElement.scrollWidth <= innerWidth);
  }
  if (lesson === 4){
    const bars = document.querySelector('[data-block="bars"]');
    const rows = all('.lb-bar', bars);
    t('the pilot chart has four bars, the one that matters highlighted', rows.length === 4 && rows.filter(r => r.classList.contains('is-on')).length === 1 && rows[3].classList.contains('is-on'));
    t('fictional numbers are labelled as such', /Fictional numbers/.test(bars.textContent));
    rows[3].focus(); await sleep(20);
    const tip = document.querySelector('.lb-tip');
    t('a bar shows its value and detail on hover or focus', !!tip && !tip.hidden && /50%/.test(tip.textContent) && /part payments/.test(tip.textContent));
    rows[3].blur();
    t('lesson 4 shows the ways to test an idea in order', all('.lb-step', document.querySelector('[data-block="flow"]')).length === 4);
  }
  if (lesson === 5){
    t('the failure reasons chart cites its source', /CB Insights/.test(document.querySelector('[data-block="bars"]').textContent));
    t('the reflection is still there at the end', !!document.querySelector('#reflectionContainer textarea'));
  }
}

async function lessonFlow(store){
  await window.markCompleteAndContinue();
  await sleep(600);
  const share = store['orgs/orgA/members/uLes'];
  const prog = store['progress/uLes'];
  t('the lesson is saved on the person\'s own progress as before', prog.courses['discovery-novice'] && prog.courses['discovery-novice'].completed.indexOf(5) > -1);
  const today = window.NotifyCore.dateKey(Date.now(), -new Date().getTimezoneOffset());
  t('the finished lesson is counted for today, for the weekly goal', prog.lessonLog && prog.lessonLog[today] === 1, JSON.stringify(prog.lessonLog));
  t('finishing the course shows the outline with every lesson done', all('#lessonRail .rail-list a.done').length === 5 && /5 of 5 lessons/.test($('lessonRail').textContent));
  await window.markCompleteAndContinue();
  await sleep(400);
  t('finishing the same lesson again does not count twice', store['progress/uLes'].lessonLog[today] === 1, JSON.stringify(store['progress/uLes'].lessonLog));
  if (window.__scn === 'member'){
    t('finishing the last lesson refreshes the company copy with all five lessons', !!share && share.courses['discovery-novice'] && share.courses['discovery-novice'].completed.length === 5 && share.courses['discovery-novice'].lastLesson === 5, JSON.stringify(share));
    t('last active moved forward to the lesson time', !!share && typeof share.lastActiveAt === 'string' && Date.parse(share.lastActiveAt) > Date.parse('2026-10-06T10:00:00.000Z'));
    t('the company copy never carries reflections or the phone number', !!share && !/PRIVATE|reflection|template|555-0100|profile/.test(JSON.stringify(share)), JSON.stringify(share));
  } else {
    t('a person with no company: finishing a lesson writes nothing for any company', Object.keys(store).filter(p => p.indexOf('orgs/') === 0).length === 0);
  }
}

// The article-style figures (lesson-figures.js): every slot in the lesson becomes a drawn figure.
async function figTests(){
  const figs = all('#lessonBody figure.pf');
  t('every figure slot in the lesson is drawn, none left empty', figs.length >= 1 && all('#lessonBody [data-fig]').length === 0, figs.length + ' figures');
  const title = figs[0] && figs[0].querySelector('.pf-title');
  t('a figure has a visible serif title, like the articles', !!title && title.offsetHeight > 0 && /Fraunces/.test(getComputedStyle(title).fontFamily), title && getComputedStyle(title).fontFamily);
  t('a figure sits on the cream card in light mode', getComputedStyle(figs[0]).backgroundColor === 'rgb(244, 242, 238)', getComputedStyle(figs[0]).backgroundColor);
  t('figures are text, not pictures: their words are in the page for readers and screen readers', figs.every(f => f.textContent.trim().length > 20));
  const course = new URLSearchParams(location.search).get('course');
  if (course === 'aiOrg-experienced'){
    t('the copilot metrics: four number tiles and eight weeks of columns', all('.pf-stat', figs[0]).length === 4 && all('.pf-colbar', figs[0]).length === 8 && /68%/.test(figs[0].textContent));
  }
  if (course === 'prioritization-novice'){
    t('the matrix: four labelled quadrants with the five example items plotted', all('.pf-quad').length === 4 && all('.pf-pt').length === 5 && /Money pits/.test($('lessonBody').textContent));
  }
  if (course === 'discovery-experienced'){
    const fig = figs[0], para = all('#lessonBody > p')[0], check = $('checkContainer'), r = (el) => el.getBoundingClientRect();
    t('the workflow is drawn: the product as a detour off one line, and as a step on the other', !!fig.querySelector('.pf-cl-detour .pf-detour') && !!fig.querySelector('.pf-cn-hl') && all('.pf-lane', fig).length === 2);
    t('one reading column: the figure, the text and the quick checks share the same left and right edges',
      Math.abs(r(fig).left - r(para).left) < 2 && Math.abs(r(fig).right - r(para).right) < 2 && Math.abs(r(check).left - r(para).left) < 2 && Math.abs(r(check).right - r(para).right) < 2,
      [r(fig).left, r(fig).right, r(para).left, r(para).right, r(check).left, r(check).right].map(Math.round).join(','));
    t('figure text keeps its own size, not the lesson paragraph size', getComputedStyle(fig.querySelector('.pf-foot')).fontSize !== getComputedStyle(para).fontSize);
  }
  if (course === 'aiIndividual-moderate'){
    const btn = document.querySelector('#lessonBody .pf-reveal-btn'), box = btn && btn.parentNode, hidden = box ? all('.pf-pr-hid', box) : [];
    t('the "after" side waits behind a question, hidden from screen readers', !!btn && hidden.length === 5 && hidden.every(c => c.getAttribute('aria-hidden') === 'true') && /what changes/i.test(btn.textContent));
    btn.click(); await sleep(30);
    t('choosing Show me reveals every row, for screen readers too, and moves focus there', !box.querySelector('.pf-pr-hid') && !box.querySelector('.pf-reveal-btn') && !box.querySelector('[aria-hidden="true"]:not(.pf-pr-arrow):not(svg)') && document.activeElement === box);
  }
  document.documentElement.setAttribute('data-theme', 'dark'); await sleep(50);
  t('in dark mode the figure turns dark too', getComputedStyle(figs[0]).backgroundColor === 'rgb(27, 33, 48)', getComputedStyle(figs[0]).backgroundColor);
}

// "Listen to this lesson": shown only for a lesson that has audio, with its length, the speed, and nothing on a lesson without.
async function listenTests(){
  const box = $('lessonListen'), audio = box.querySelector('audio');
  if (window.__scn === 'noaudio'){
    t('a lesson with no audio yet shows no Listen bar', !box.classList.contains('ready') && getComputedStyle(box).display === 'none');
    t('and no Listen button', $('lessonFmts').hidden);
    return;
  }
  const tg = $('listenToggle');
  t('a narrated lesson shows a Listen button with its length, and the player stays closed', !$('lessonFmts').hidden && /Listen\s*2 min/.test(tg.textContent) && tg.getAttribute('aria-expanded') === 'false' && getComputedStyle(box).display === 'none', tg.textContent);
  tg.click(); await sleep(60);
  t('Listen opens the player in place', tg.getAttribute('aria-expanded') === 'true' && getComputedStyle(box).display !== 'none' && /2:08/.test(box.textContent), box.textContent.replace(/\s+/g, ' '));
  // read-along: the narration's line times arrive on first play; the first paragraph is read at 0:00
  audio.dispatchEvent(new Event('play')); await sleep(400);
  const on = document.querySelector('#lessonBody .ra-on');
  t('read-along fetches this lesson\'s line times on first play', window.__fetched.some(u => /audio\/lessons\/lines\/discovery-novice-2\.json$/.test(u)), window.__fetched.join());
  t('and highlights the line being read, word by word', !!on && on === window.PALessonScript.read($('lessonBody')).els[0] && !!on.querySelector('.ra-w.ra-now'));
  t('a Read along switch shows, on', !box.querySelector('.listen-ra').hidden && box.querySelector('.listen-ra').getAttribute('aria-pressed') === 'true');
  box.querySelector('.listen-ra').click(); await sleep(30);
  t('switching it off clears the highlight, and it stays off', !document.querySelector('#lessonBody .ra-on') && localStorage.getItem('pa-read-along') === 'off');
  box.querySelector('.listen-ra').click(); await sleep(30);
  t('back on, it highlights again', !!document.querySelector('#lessonBody .ra-on') && localStorage.getItem('pa-read-along') === null);
  audio.dispatchEvent(new Event('pause'));
  tg.click(); await sleep(40);
  t('Listen again closes the player', tg.getAttribute('aria-expanded') === 'false' && getComputedStyle(box).display === 'none');
  tg.click(); await sleep(40);
  t('it plays this lesson\'s file', /\/audio\/lessons\/discovery-novice-2\.mp3$/.test(audio.src), audio.src);
  t('the audio is only downloaded when someone presses play', audio.getAttribute('preload') === 'none');
  t('the position slider spans the whole lesson', box.querySelector('.listen-seek').max === '128');
  const sp = box.querySelector('.listen-speed');
  try { localStorage.removeItem('pa-listen-speed'); } catch (e) {}
  sp.click(); t('the speed button steps up: 1.25x', sp.textContent === '1.25x' && audio.playbackRate === 1.25);
  sp.click(); sp.click(); sp.click(); t('and wraps back round to 1x', sp.textContent === '1x' && audio.playbackRate === 1);
  sp.click(); t('the chosen speed is remembered', localStorage.getItem('pa-listen-speed') === '1.25');
  t('the list of narrated lessons is fetched once', window.__fetched.filter(u => /index\.json/.test(u)).length === 1, window.__fetched.join());
  const tb = document.querySelector('[data-tour="lesson"]');
  t('How lessons work sits in the course outline on a wide screen, else beside Back to My Learning', window.innerWidth >= 1080 ? !!tb.closest('#railTour') : !!tb.closest('#lessonTop'), tb.parentNode.id);
  const next = all('.rail-list a', $('lessonRail')).find(a => /&lesson=3$/.test(a.getAttribute('href')));
  t('the Listen bar sits under the lesson heading, before the lesson', box.compareDocumentPosition($('lessonBody')) & Node.DOCUMENT_POSITION_FOLLOWING);
  t('every other lesson in the outline is still a link', !!next);
  t('no Related listening in the outline (the Listen & watch page was retired)', !$('railListen') && !/\/listen/.test($('lessonRail').innerHTML));
}

(async function(){
  try {
    await sleep(2500);
    const store = window.__store;
    t('the lesson page loads without errors under the new import', typeof window.markCompleteAndContinue === 'function' && (window.__errs || []).length === 0, (window.__errs || []).join(' ; '));
    t('opening a lesson alone does not touch any company record', !store['orgs/orgA/members/uLes']);
    if (window.__scn === 'nav'){
      sessionStorage.removeItem('navlog');
      window.markCompleteAndContinue();   // this one changes the page; the browser tool reads the result afterwards
      return;
    }
    if (window.__scn === 'listen') await tourCheck('lesson', window.innerWidth < 900 ? 'Listen' : 'Course outline');
    if (window.__scn === 'listen'){
      // once taken, the tour is remembered; Help offers this page's tour (its button leaves the page on the next visit)
      t('taking the tour is remembered on this browser', JSON.parse(localStorage.getItem('pa-tours-taken') || '[]').indexOf('lesson') > -1);
      document.querySelector('[data-pa="help"]').click(); await sleep(80);
      const ht = document.querySelector('.pa-help-tour');
      t('Help offers "Take the tour of this page" first', !!ht && !ht.hidden && document.querySelector('[data-tour-fallback]').hidden);
      ht.click(); await sleep(120);
      t('and it starts this page\'s tour', !!document.querySelector('.guide-pop') && !document.querySelector('.pa-help-back.open'));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(30);
    }
    if (window.__scn === 'listen' || window.__scn === 'noaudio') await listenTests();
    else if (window.__scn === 'listenopen'){
      const box = document.getElementById('lessonListen');
      t('from the Library (&listen=1): the player opens, ready to play, with nothing playing yet', box.classList.contains('open') && document.getElementById('listenToggle').getAttribute('aria-expanded') === 'true' && document.querySelector('#lessonListen audio').paused);
    }
    else if (window.__scn === 'blocks') await blockTests();
    else if (window.__scn === 'figs') await figTests();
    else await lessonFlow(store);
  } catch (e) { out.push('FAIL crashed: ' + (e && e.stack ? e.stack.split('\n').slice(0, 2).join(' / ') : e)); }
  (window.__errs || []).forEach(e => out.push('PAGE-ERROR [' + window.__scn + '] ' + e));
  document.documentElement.setAttribute('data-results', out.join(' || '));
})();
