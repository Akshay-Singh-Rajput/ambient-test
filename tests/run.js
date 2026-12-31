// Display logic tests. Run from the repo root: node tests/run.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const DISPLAY = path.join(__dirname, '..', 'ambient-display');

// Load the real scripts, in index.html order, skipping the ones that need a DOM.
function load(globals) {
  const context = Object.assign({ window: { location: { search: '' } } }, globals);
  vm.createContext(context);
  const html = fs.readFileSync(path.join(DISPLAY, 'index.html'), 'utf8');
  for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) {
    if (/shell|renderer|refresh|app\.js|theme/.test(src)) continue;
    vm.runInContext(fs.readFileSync(path.join(DISPLAY, src), 'utf8'), context, { filename: src });
  }
  context.AmbientDisplay.context = context;
  return context.AmbientDisplay;
}

function screenAt(config, now) {
  const app = load();
  app.configLoader.setConfig(config);
  app.providerRegistry.initializeAll(app.configLoader.getConfig());
  return app.presentationEngine.buildScreen(now);
}

function reminders(items, hour, minute, extra) {
  const config = Object.assign({ agenda: { items } }, extra);
  const screen = screenAt(config, new Date(2027, 0, 1, hour, minute));
  return Array.from(screen.bedsideReminders, (r) => r.payload.title);
}

const flight = (date, time, title = 'Flight') => ({ type: 'flight', title, date, time });
const tests = {};
const test = (name, fn) => { tests[name] = fn; };

test('a flight dated today shows after midnight', () => {
  assert.deepStrictEqual(reminders([flight('2027-01-01', '05:30')], 0, 30), ['Flight']);
});

test('it is gone once its time has passed', () => {
  assert.deepStrictEqual(reminders([flight('2027-01-01', '05:30')], 5, 29), ['Flight']);
  assert.deepStrictEqual(reminders([flight('2027-01-01', '05:30')], 5, 30), []);
});

test('"tomorrow" means the coming morning after midnight', () => {
  assert.deepStrictEqual(reminders([flight('tomorrow', '05:30')], 0, 30), ['Flight']);
  assert.deepStrictEqual(reminders([flight('tomorrow', '05:30')], 5, 45), []);
});

test('today calendar events before the cutoff are included', () => {
  const calendar = { events: [{ title: 'Workout', date: 'today', time: '07:00' }] };
  assert.deepStrictEqual(reminders([], 1, 0, { calendar }), ['Workout']);
});

test('later, past-dated and next-day items are left out', () => {
  const items = [
    flight('2027-01-01', '10:00', 'After cutoff'),
    flight('2026-12-31', '05:30', 'Yesterday'),
    flight('2027-01-02', '05:30', 'Next day')
  ];
  assert.deepStrictEqual(reminders(items, 0, 30), []);
});

test('before midnight, bedside still looks at the next day', () => {
  const intentPhases = {
    prepare: { startTime: '21:00', endTime: '23:00' },
    bedside: { startTime: '23:00', endTime: '06:00' }
  };
  const items = [flight('2027-01-02', '05:30')];
  assert.deepStrictEqual(reminders(items, 23, 30, { intentPhases }), ['Flight']);
});

// A config loader whose requests are answered from `server`.
function loaderFor(server) {
  function FakeRequest() {
    this.open = (method, url) => { server.url = url; };
    this.send = () => {
      this.readyState = 4;
      this.status = server.status;
      this.responseText = server.body;
      this.onreadystatechange();
    };
  }
  return load({ XMLHttpRequest: FakeRequest }).configLoader;
}

function reloadResult(loader) {
  let result = null;
  loader.reload((config) => { result = config; });
  return result;
}

test('reload reports a config only when the file has changed', () => {
  const server = { status: 200, body: '{"user":{"name":"A"}}' };
  const loader = loaderFor(server);
  loader.load(() => {});
  assert.strictEqual(reloadResult(loader), null);
  server.body = '{"user":{"name":"B"}}';
  assert.strictEqual(reloadResult(loader).user.name, 'B');
  assert.strictEqual(reloadResult(loader), null);
  assert.ok(/config\.json\?t=\d+$/.test(server.url), server.url);
});

test('reload keeps the current config when the request or file is bad', () => {
  const server = { status: 200, body: '{"user":{"name":"A"}}' };
  const loader = loaderFor(server);
  loader.load(() => {});
  for (const [status, body] of [[500, ''], [0, ''], [200, '{"user":'], [200, ''], [200, '[]'], [200, 'null']]) {
    Object.assign(server, { status, body });
    assert.strictEqual(reloadResult(loader), null, status + ' ' + body);
    assert.strictEqual(loader.getConfig().user.name, 'A');
  }
});

// The renderer with a simulated clock and just enough DOM for the ambient slot.
function rendererWithClock() {
  const timers = new Map();
  let now = 0;
  let nextId = 1;
  const elements = [];
  function element() {
    let html = '';
    const node = {
      className: '',
      style: {},
      get innerHTML() { return html; },
      set innerHTML(value) { html = value; },
      get firstChild() { return { html }; },
      appendChild(child) { if (child.html !== undefined) html = child.html; },
      querySelector: () => null,
      setAttribute() {},
      removeAttribute() {},
      addEventListener() {}
    };
    elements.push(node);
    return node;
  }
  const app = load({
    document: { createElement: element, querySelector: () => null, documentElement: { className: '' } },
    window: {
      location: { search: '' },
      setInterval(fn, ms) { timers.set(nextId, { fn, ms, due: now + ms }); return nextId++; },
      clearInterval(id) { timers.delete(id); }
    }
  });
  const file = path.join(DISPLAY, 'js', 'display-renderer.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), app.context);
  app.displayRenderer.mount(element(), {});

  return {
    renderer: app.displayRenderer,
    shown: () => elements.find((e) => e.className.startsWith('ambient-ambient')).innerHTML,
    advance(ms) {
      for (const end = now + ms; now < end;) {
        now += 1000;
        for (const timer of Array.from(timers.values())) {
          if (timer.due <= now) { timer.due += timer.ms; timer.fn(); }
        }
      }
    }
  };
}

const note = (text) => ({ id: 'notes', payload: { text } });
const quote = { id: 'quote', payload: { text: 'Q', author: '' } };
const message = { id: 'personalMessage', payload: { text: 'M' } };

// Re-render every 60 s, as app.js does, and record what the slot shows.
function watch(view, items, seconds) {
  const seen = [];
  for (let t = 0; t < seconds; t += 1) {
    if (t % 60 === 0) view.renderer.render({ ambient: items.slice() });
    seen.push(view.shown());
    view.advance(1000);
  }
  return seen.join('');
}

test('every ambient item appears although the screen refreshes', () => {
  const seen = watch(rendererWithClock(), [note('N'), message, quote], 200);
  for (const kind of ['note', 'message', 'quote']) {
    assert.ok(seen.includes('ambient-block--' + kind), kind + ' never shown');
  }
});

test('a refresh updates the text of the item on screen', () => {
  const view = rendererWithClock();
  view.renderer.render({ ambient: [note('Old'), quote] });
  view.renderer.render({ ambient: [note('New'), quote] });
  assert.ok(view.shown().includes('New'));
});

// The day screen at a given time on 1 January 2027.
function dayScreen(config, hour, minute) {
  const screen = screenAt(config, new Date(2027, 0, 1, hour, minute));
  const all = [screen.hero].concat(Array.from(screen.context)).filter(Boolean);
  return {
    agenda: all.find((item) => item.id === 'agenda'),
    calendar: all.find((item) => item.id === 'calendar')
  };
}

const standup = { type: 'appointment', title: 'Standup', date: 'today', time: '10:30' };

test('a timed agenda item stays for an hour, then leaves the day screen', () => {
  const config = { agenda: { items: [standup] } };
  assert.strictEqual(dayScreen(config, 11, 30).agenda.payload.title, 'Standup');
  assert.strictEqual(dayScreen(config, 11, 31).agenda, undefined);
});

test('the next agenda item takes over from a finished one', () => {
  const dinner = { type: 'appointment', title: 'Dinner', date: 'tomorrow', time: '20:00' };
  const config = { agenda: { items: [standup, dinner] } };
  assert.strictEqual(dayScreen(config, 16, 0).agenda.payload.title, 'Dinner');
});

test('an item without a time stays all day', () => {
  const config = { agenda: { items: [{ type: 'birthday', title: 'B', date: 'today' }] } };
  assert.strictEqual(dayScreen(config, 20, 0).agenda.payload.title, 'B');
});

test('finished calendar events are not counted or shown as next', () => {
  const events = ['07:00', '13:00', '18:00'].map((time) => ({ title: time, date: 'today', time }));
  const config = { calendar: { events } };
  const calendar = dayScreen(config, 14, 30).calendar.payload;
  assert.strictEqual(calendar.next.time, '18:00');
  assert.strictEqual(calendar.total, 1);
  assert.strictEqual(dayScreen(config, 19, 30).calendar, undefined);
});

// What the Normal theme chooses at a given time on 1 January 2027.
function day(config, hour) {
  const app = load();
  return app.dayScreen.build(app.configLoader.normalizeConfig(config), new Date(2027, 0, 1, hour, 0));
}

const busy = {
  agenda: { items: [{ type: 'appointment', title: 'Lunch', date: 'today', time: '13:00' }] },
  calendar: { events: [{ title: 'Lunch', date: 'today', time: '13:00' }, { title: 'Bank', date: 'today', time: '18:00' }] },
  personalMessages: [{ scope: 'morning', text: 'Good luck' }, { scope: 'evening', text: 'Rest well' }],
  photos: { items: [{ src: 'a.svg' }] },
  notes: [{ text: 'One', pinned: true }, { text: 'Two', pinned: true }]
};

test('morning leads with the morning note', () => {
  const model = day(busy, 9);
  assert.strictEqual(model.lead.text, 'Good luck');
  assert.deepStrictEqual(Array.from(model.rest, (i) => i.title), ['Lunch', 'Bank']);
});

test('day leads with the next event and lists the rest once', () => {
  const model = day(busy, 12);
  assert.strictEqual(model.lead.item.title, 'Lunch');
  assert.deepStrictEqual(Array.from(model.rest, (i) => i.title), ['Bank']);
});

test('evening leads with the photo and a note', () => {
  const model = day(busy, 17);
  assert.strictEqual(model.lead.kind, 'photo');
  assert.strictEqual(model.lead.text, 'Rest well');
});

test('an important item today takes the centre in the morning', () => {
  const config = Object.assign({}, busy, { agenda: { items: [{ type: 'flight', title: 'Flight', date: 'today', time: '15:00' }] } });
  assert.strictEqual(day(config, 9).lead.item.title, 'Flight');
});

test('nothing planned shows the photo, and mentions tomorrow', () => {
  const config = { photos: busy.photos, agenda: { items: [{ title: 'Dentist', date: 'tomorrow', time: '07:00' }] } };
  const model = day(config, 12);
  assert.strictEqual(model.lead.kind, 'photo');
  assert.strictEqual(model.tomorrow.title, 'Dentist');
});

test('every pinned note gets a turn on the bottom line', () => {
  assert.deepStrictEqual(Array.from(day(busy, 9).lines, (l) => l.text), ['One', 'Two']);
});

test('tomorrow mentions the important item first', () => {
  const config = { agenda: { items: [
    { type: 'reminder', title: 'Gift', date: 'tomorrow' },
    { type: 'flight', title: 'Flight', date: 'tomorrow', time: '05:30' }
  ] } };
  assert.strictEqual(day(config, 18).tomorrow.title, 'Flight');
});

test('the header shows weekday and date on iOS 9, which ignores date options', () => {
  const made = [];
  const element = () => {
    const node = { style: {}, textContent: '', appendChild() {}, setAttribute() {} };
    made.push(node);
    return node;
  };
  const app = load({
    document: { createElement: element },
    window: { location: { search: '' }, setInterval: () => 1, clearInterval() {} }
  });
  vm.runInContext("Date.prototype.toLocaleDateString = function () { return 'full date'; };", app.context);
  vm.runInContext("Date = class extends Date { constructor() { super(2027, 0, 1, 9, 0); } };", app.context);
  vm.runInContext(fs.readFileSync(path.join(DISPLAY, 'js', 'shell.js'), 'utf8'), app.context);
  app.shell.mount(element(), app.configLoader.normalizeConfig({}));

  const text = (name) => made.find((n) => n.className === 'ambient-shell__' + name).textContent;
  assert.strictEqual(text('weekday'), 'Friday');
  assert.strictEqual(text('date'), '1 January 2027');
});

test('the Warm theme keeps the note in the centre during the day', () => {
  const warm = Object.assign({ theme: { name: 'warm' }, user: { from: 'A' } }, busy);
  const model = day(warm, 12);
  assert.strictEqual(model.lead.kind, 'note');
  assert.strictEqual(model.from, 'A');
  assert.deepStrictEqual(Array.from(model.rest, (i) => i.title), ['Lunch', 'Bank']);
});

test('an important item still takes the centre in the Warm theme', () => {
  const warm = Object.assign({}, busy, {
    theme: { name: 'warm' },
    agenda: { items: [{ type: 'flight', title: 'Flight', date: 'today', time: '15:00' }] }
  });
  assert.strictEqual(day(warm, 9).lead.item.title, 'Flight');
});

test('an unknown theme falls back to normal', () => {
  assert.strictEqual(day(Object.assign({ theme: { name: 'neon' } }, busy), 9).theme, 'normal');
});

// The whole screen on 1 January 2027, for a special-day config.
const special = (date, extra) => Object.assign(
  { user: { name: 'Subi' }, agenda: { items: [{ type: 'birthday', title: "Subi's Birthday", date }] } }, extra);
const at = (config, hour) => screenAt(config, new Date(2027, 0, 1, hour, 0));

test('celebration starts on the day, not before', () => {
  assert.strictEqual(at(special('2027-01-01'), 12).displayMode, 'celebration');
  assert.notStrictEqual(at(special('2027-01-02'), 12).displayMode, 'celebration');
});

test('a birthday comes round every year', () => {
  assert.strictEqual(day(special('1999-01-01'), 12).celebration.headline, 'Happy birthday, Subi!');
});

test('her birthday message is shown with the greeting', () => {
  const config = { user: { name: 'Subi', from: 'A' }, personalMessages: [{ scope: 'birthday', date: '2000-01-01', text: 'Yay' }] };
  const party = day(config, 9).celebration;
  assert.strictEqual(party.text, 'Yay');
  assert.strictEqual(party.from, 'A');
});

test('the night screen stays dark, with a small greeting', () => {
  for (const hour of [22, 1]) {
    const screen = at(special('2027-01-01'), hour);
    assert.ok(screen.displayMode === 'prepare' || screen.displayMode === 'bedside', screen.displayMode);
    assert.strictEqual(screen.nightGreeting, 'Happy birthday, Subi!');
  }
});

test('plans on a special day stay on the bottom line', () => {
  const config = special('2027-01-01', { calendar: { events: [{ title: 'Dinner', date: 'today', time: '20:00' }] } });
  assert.deepStrictEqual(Array.from(day(config, 12).lines, (l) => l.text), ['Dinner, 8:00 PM']);
});

const errand = { type: 'reminder', title: 'Post letter', date: '2026-12-30', time: '09:00' };
const errands = { agenda: { items: [errand] } };

test('an overdue reminder stays until it is ticked', () => {
  const titles = (model) => Array.from([model.lead.item].concat(Array.from(model.rest)).filter(Boolean), (i) => i.title);
  assert.deepStrictEqual(titles(day(errands, 15)), ['Post letter']);
});

test('a ticked reminder is crossed out that day and gone the next', () => {
  const app = load();
  const config = app.configLoader.normalizeConfig(errands);
  const today = new Date(2027, 0, 1, 15, 0);
  app.dayScreen.toggleTick(errand, today);
  assert.strictEqual(app.dayScreen.build(config, today).rest[0].done, true);
  assert.strictEqual(app.dayScreen.build(config, new Date(2027, 0, 2, 9, 0)).rest.length, 0);
  app.dayScreen.toggleTick(errand, today);
  assert.strictEqual(app.dayScreen.build(config, today).lead.item.done, false);
});

test('ticks survive a page reload', () => {
  const stored = {};
  const window = { location: { search: '' }, localStorage: {
    getItem: (k) => stored[k] || null, setItem: (k, v) => { stored[k] = v; } } };
  const today = new Date(2027, 0, 1, 15, 0);
  load({ window }).dayScreen.toggleTick(errand, today);
  assert.ok(load({ window }).dayScreen.tickedOn(errand, today));
});

// A page load with a given network answer and on-device storage.
function startWith(server, stored) {
  function FakeRequest() {
    this.open = (method, url) => { this.url = url; };
    this.send = () => {
      const fresh = this.url.indexOf('?t=') !== -1;
      const body = fresh ? server.online : server.saved;
      this.readyState = 4;
      this.status = body ? 200 : 0;
      this.responseText = body;
      this.onreadystatechange();
    };
  }
  const window = { location: { search: '' }, localStorage: {
    getItem: (k) => stored[k] || null, setItem: (k, v) => { stored[k] = v; } } };
  let name = null;
  load({ window, XMLHttpRequest: FakeRequest }).configLoader.load((e, config) => { name = config && config.user.name; });
  return name;
}

const named = (name) => JSON.stringify({ user: { name } });

test('without a network, the last config seen is used', () => {
  const stored = {};
  assert.strictEqual(startWith({ online: named('Latest'), saved: named('Old') }, stored), 'Latest');
  assert.strictEqual(startWith({ online: null, saved: named('Old') }, stored), 'Latest');
});

test('the copy saved with the page is the last resort', () => {
  assert.strictEqual(startWith({ online: null, saved: named('Old') }, {}), 'Old');
  assert.strictEqual(startWith({ online: '{broken', saved: named('Old') }, {}), 'Old');
});

test('the offline file list is up to date (node tools/stamp-offline.js)', () => {
  const offline = require('../tools/stamp-offline.js');
  assert.strictEqual(fs.readFileSync(offline.file, 'utf8').replace(/\r\n/g, '\n'), offline.build());
});

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try {
    fn();
    console.log('ok   ' + name);
  } catch (error) {
    failed += 1;
    console.log('FAIL ' + name + '\n     ' + error.message.replace(/\n/g, '\n     '));
  }
}
console.log(`\n${Object.keys(tests).length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
