'use strict';
const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const sheet = one('.sheet');
const menu = one('#menu');
const toggle = one('.toggle');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  menu.classList.toggle('open', open);
}
function fit() {
  const width = document.documentElement.clientWidth;
  sheet.style.setProperty('--scale', width >= 1024 ? width / 1440 : 1);
  if (width >= 1024) setMenu(false);
}
fit();
window.addEventListener('resize', fit);
toggle.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
toggle.addEventListener('keydown', event => {
  if (event.key === 'Tab' && !event.shiftKey && menu.classList.contains('open')) {
    event.preventDefault();
    menu.firstElementChild.focus();
  }
});
document.addEventListener('click', event => {
  if (!toggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});
one('header').addEventListener('focusout', event => {
  if (!one('header').contains(event.relatedTarget)) setMenu(false);
});

const range = one('.track input');
let current = Number(range.value);
let frame;
function render(value) {
  current = value;
  const rounded = Math.round(value);
  one('.track').style.setProperty('--position', value + '%');
  one('.before').style.opacity = Math.max(0, (50 - value) / 50);
  one('.after').style.opacity = Math.max(0, (value - 50) / 50);
  range.setAttribute('aria-valuetext', rounded === 0 ? 'Před úpravou' :
    rounded === 100 ? 'Po úpravě' : 'Průběh proměny, ' + rounded + ' procent');
}
function compare() {
  cancelAnimationFrame(frame);
  render(Number(range.value));
}
// Plynule projede zadané zastávky [hodnota, trvání v ms, pauza v ms].
function glide(stops, done) {
  cancelAnimationFrame(frame);
  if (!stops.length) return done && done();
  const [[target, duration, hold = 0], ...rest] = stops;
  const from = current;
  let began;
  const tick = now => {
    began ??= now;
    const t = Math.min(1, (now - began) / duration);
    const eased = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    range.value = from + (target - from) * eased;
    render(from + (target - from) * eased);
    if (now - began < duration + hold) frame = requestAnimationFrame(tick);
    else glide(rest, done);
  };
  frame = requestAnimationFrame(tick);
}
range.addEventListener('input', compare);
all('[data-state]').forEach(button => button.addEventListener('click', () => {
  const target = Number(button.dataset.state);
  if (!reduced.matches) return glide([[target, 1300]]);
  range.value = target;
  compare();
}));
compare();

// Ukázka proměny, jakmile se část objeví: před, po, zpět na střed. Přeskočí se, jakmile návštěvník na posuvník sáhne.
let touched = false;
['pointerdown', 'keydown'].forEach(type => one('.compare').addEventListener(type, () => {
  touched = true;
  cancelAnimationFrame(frame);
  one('.knob').classList.remove('hint');
}));
function demo() {
  if (touched || reduced.matches) return;
  glide([[0, 1500, 600], [100, 3200, 1100], [50, 1700]], () => one('.knob').classList.add('hint'));
}
if ('IntersectionObserver' in window) {
  new IntersectionObserver((entries, observer) => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    setTimeout(demo, 900);
  }, {threshold:.5}).observe(one('.stage'));
}

// Úvodní video: mimo obrazovku se zastaví, při omezeném pohybu čeká na tlačítko.
const film = one('.film');
const filmToggle = one('.film-toggle');
let filmWanted = !reduced.matches;
let filmVisible = true;
function runFilm() {
  filmToggle.classList.toggle('paused', !filmWanted);
  filmToggle.setAttribute('aria-label', filmWanted ? 'Pozastavit video' : 'Přehrát video');
  if (!filmWanted || !filmVisible) return film.pause();
  film.play().catch(error => {
    // Prohlížeč automatické spuštění nepovolil (třeba úsporný režim): zůstane fotka a tlačítko.
    if (error.name !== 'NotAllowedError') return;
    filmWanted = false;
    runFilm();
  });
}
film.muted = true;
filmToggle.hidden = false;
filmToggle.addEventListener('click', () => {
  filmWanted = !filmWanted;
  runFilm();
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(entries => {
    filmVisible = entries.at(-1).isIntersecting;
    runFilm();
  }).observe(one('#hero'));
}
runFilm();

// Postupné odhalení obsahu při posouvání stránky.
if (!reduced.matches && 'IntersectionObserver' in window) {
  const items = all('.stage, .service, #process, #postup li, .banner');
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach((entry, index) => {
      entry.target.style.setProperty('--n', index);
      entry.target.classList.add('in');
      observer.unobserve(entry.target);
    });
  }, {threshold:.2});
  items.forEach(item => {
    item.classList.add('reveal');
    observer.observe(item);
  });
}

// Hloubka úvodní scény a světlo na kartách podle kurzoru. Jen pro myš, ne pro dotyk.
if (!reduced.matches && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const hero = one('#hero');
  const scene = one('.scene');
  let goal = [0, 0];
  let shown = [0, 0];
  let moving = false;
  const follow = () => {
    shown = shown.map((value, axis) => value + (goal[axis] - value) * .05);
    scene.style.setProperty('--px', shown[0].toFixed(2) + 'px');
    scene.style.setProperty('--py', shown[1].toFixed(2) + 'px');
    moving = shown.some((value, axis) => Math.abs(goal[axis] - value) > .05);
    if (moving) requestAnimationFrame(follow);
  };
  const aim = (x, y) => {
    goal = [x, y];
    if (!moving) {
      moving = true;
      requestAnimationFrame(follow);
    }
  };
  hero.addEventListener('pointermove', event => {
    const box = hero.getBoundingClientRect();
    aim(-24 * ((event.clientX - box.left) / box.width - .5), -8 * ((event.clientY - box.top) / box.height - .5));
  });
  hero.addEventListener('pointerleave', () => aim(0, 0));
  all('.service').forEach(card => card.addEventListener('pointermove', event => {
    const box = card.getBoundingClientRect();
    card.style.setProperty('--mx', (event.clientX - box.left) / box.width * 100 + '%');
    card.style.setProperty('--my', (event.clientY - box.top) / box.height * 100 + '%');
  }));
}

const descriptions = [
  'Odstraníme náletové dřeviny, křoviny i zbytky větví. Při prohlídce se domluvíme, které stromy a keře zachovat a kam se s technikou dostaneme.',
  'Zhodnotíme stav půdy, srovnáme nerovnosti a připravíme podklad podle toho, zda na místě plánujete trávník, záhony nebo sad.',
  'Projdeme s vámi zahradu a vybereme, co má zůstat. Naplánujeme obnovu trávníku, výsadbu a návaznost cest na terasu.',
  'Podle sezóny zajistíme sečení, střih keřů i péči o záhony. Rozsah a četnost návštěv určíme podle potřeb zahrady.'
];
const services = all('.service strong').map(item => item.textContent);
const dialog = one('dialog');
const form = one('form');
const draft = one('.draft');
const message = one('.draft textarea');
const statusText = one('[role=status]');
const select = form.elements.service;
services.forEach(name => select.add(new Option(name, name)));
const views = {
  about: ['O nás', 'V GREENDEPOT čistíme zarostlé pozemky, obnovujeme půdu a renovujeme zahrady po celé České republice. Začínáme prohlídkou pozemku a návrhem prací včetně ceny.'],
  contact: ['Kontakt', 'Pro nezávaznou poptávku si připravte lokalitu, přibližnou plochu a stručný popis prací. Kontaktní údaje firmy zatím nejsou v této ukázce uvedené.'],
  gallery: ['Ukázka proměny'],
  request: ['Nezávazná poptávka']
};
const scenes = [
  ['.before', 'Před úpravou', 'Zarostlý pozemek s pařezem a odkrytou zeminou'],
  ['.main-shot', 'Úprava terénu', 'Bagr mezi původní a obnovenou částí zahrady'],
  ['.after', 'Po úpravě', 'Obnovený trávník a osázené záhony'],
  ['.banner img', 'Detail výsadby', 'Kamenné schody na terasu mezi květinami']
];
let position = 0;
let timer;
function showScene(index) {
  position = (index + scenes.length) % scenes.length;
  const [selector, label, alt] = scenes[position];
  const photo = one('figure img');
  photo.src = one(selector).getAttribute('src');
  photo.alt = alt;
  if (!reduced.matches) photo.animate([{opacity:0, scale:1.02}, {opacity:1, scale:1}], {duration:900, easing:'cubic-bezier(.16,1,.3,1)'});
  one('figcaption').textContent = (position + 1) + ' / ' + scenes.length + ' · ' + label + ' · Vizualizace';
}
function pause() {
  clearInterval(timer);
  timer = null;
  one('#autoplay').textContent = 'Přehrát';
}
function play() {
  if (timer) return pause();
  one('#autoplay').textContent = 'Pozastavit';
  timer = setInterval(() => showScene(position + 1), 3000);
}
function shift(direction) {
  pause();
  showScene(position + direction);
}
one('#autoplay').addEventListener('click', play);
all('[data-direction]').forEach(button => button.addEventListener('click', () => shift(Number(button.dataset.direction))));
dialog.addEventListener('keydown', event => {
  if (one('#gallery').hidden) return;
  if (event.key === 'ArrowLeft') shift(-1);
  if (event.key === 'ArrowRight') shift(1);
});
let start;
one('figure').addEventListener('touchstart', event => {start = event.touches[0].clientX}, {passive:true});
one('figure').addEventListener('touchend', event => {
  const delta = event.changedTouches[0].clientX - start;
  if (Math.abs(delta) > 40) shift(delta < 0 ? 1 : -1);
}, {passive:true});

function panel(name, index) {
  pause();
  const view = name === 'service' ? [services[index], descriptions[index]] : views[name];
  one('#detail-title').textContent = view[0];
  one('#info').hidden = !view[1];
  one('#info p').textContent = view[1] || '';
  one('#gallery').hidden = name !== 'gallery';
  one('#request').hidden = name !== 'request';
  if (name === 'service') select.selectedIndex = index + 1;
  if (name === 'request') edit();
  if (name === 'gallery') showScene(0);
  if (menu.classList.contains('open')) {
    toggle.focus();
    setMenu(false);
  }
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  one('.close').focus({preventScroll:true});
}
all('[data-service]').forEach(button => button.addEventListener('click', () => panel('service', Number(button.dataset.service))));
all('[data-panel]').forEach(button => button.addEventListener('click', () => {
  panel(button.dataset.panel);
  if (button.matches('.glass') && !reduced.matches) play();
}));
one('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', pause);
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
});

function edit() {
  draft.hidden = true;
  form.hidden = false;
  statusText.textContent = '';
}
one('#edit').addEventListener('click', () => {edit(); form.elements.person.focus()});
// Uloží poptávku do CRM. Vrací prázdný text, nebo vysvětlení, proč se to nepovedlo.
async function send(values) {
  return 'Text poptávky je připravený. Online odesílání zatím nefunguje, nikam jsme ho neposlali.';
  try {
    const response = await fetch('/api/poptavka', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(values)});
    const result = await response.json();
    return response.ok ? '' : 'Poptávka nebyla odeslána. ' + result.error;
  } catch {
    return 'Poptávku se nepodařilo odeslat. Text si můžete uložit nebo zkopírovat.';
  }
}
form.addEventListener('input', event => event.target.setCustomValidity(''));
form.addEventListener('submit', async event => {
  event.preventDefault();
  const {person, email, phone, notes} = form.elements;
  for (const field of [person, notes]) {
    if (!field.value.trim()) {
      field.setCustomValidity('Vyplňte prosím toto pole.');
      field.reportValidity();
      return;
    }
  }
  message.value = ['GREENDEPOT – nezávazná poptávka', '', 'Jméno: ' + person.value.trim(),
    'E-mail: ' + email.value.trim(), 'Telefon: ' + (phone.value.trim() || 'neuveden'), 'Služba: ' + select.value, '', notes.value.trim()].join('\n');
  const button = form.querySelector('button');
  button.disabled = true;
  button.textContent = 'Odesílám…';
  const problem = await send({name: person.value, email: email.value, phone: phone.value, service: select.value, note: notes.value});
  button.disabled = false;
  button.textContent = 'Připravit text poptávky';
  one('#draft-state').textContent = problem || 'Děkujeme, poptávka je odeslaná. Kopii si můžete uložit.';
  one('#edit').hidden = !problem;
  if (!problem) form.reset();
  form.hidden = true;
  draft.hidden = false;
  one('#draft-state').focus();
});
one('#save').addEventListener('click', () => {
  const blob = new Blob([message.value], {type:'text/plain;charset=utf-8'});
  const link = document.createElement('a');
  const address = URL.createObjectURL(blob);
  link.href = address;
  link.download = 'GREENDEPOT-poptavka.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 30000);
});
one('#copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(message.value);
    statusText.textContent = 'Text je ve schránce.';
  } catch {
    message.focus();
    message.select();
    statusText.textContent = 'Zkopírujte označený text pomocí Cmd+C nebo Ctrl+C.';
  }
});
