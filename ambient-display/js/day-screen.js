/**
 * day-screen.js — Normal and Warm themes for morning, day and evening (ES5)
 * What shows when: docs/SCREENS.md
 */

/* global AmbientDisplay */
var AmbientDisplay = AmbientDisplay || {};

AmbientDisplay.dayScreen = (function () {
  /* Today's items of these types take the centre at any time of day. */
  var IMPORTANT = { deadline: true, travel: true, flight: true, interview: true };

  var el = null;
  var mainEl = null;
  var lineEl = null;
  var lastHtml = '';
  var lines = [];
  var lineIndex = 0;
  var lineTimer = null;
  var lineKey = '';
  var TICK_KEY = 'ambient-ticks';
  var NOTE_CLOSE_MS = 60000;
  var memoryTicks = {};
  var photoOffset = 0;
  var sheetEl = null;
  var sheetTimer = null;
  var lastConfig = null;
  var tickable = [];

  /* Ticks live on this device only. Private browsing falls back to memory. */
  function readTicks() {
    try {
      return JSON.parse(window.localStorage.getItem(TICK_KEY)) || memoryTicks;
    } catch (e) {
      return memoryTicks;
    }
  }

  /* "today" means a new reminder each day, so the day is part of its key. */
  function tickId(item, now) {
    var word = String(item.date).toLowerCase();
    var daily = word === 'today' || word === 'tomorrow';

    return item.title + '|' + word + '|' + (item.time || '') +
      (daily ? '|' + AmbientDisplay.providerUtils.dayIndex(now) : '');
  }

  /* The day it was ticked, or undefined. */
  function tickedOn(item, now) {
    return readTicks()[tickId(item, now)];
  }

  function toggleTick(item, now) {
    var ticks = readTicks();
    var id = tickId(item, now);

    if (ticks[id]) {
      delete ticks[id];
    } else {
      ticks[id] = AmbientDisplay.providerUtils.dayIndex(now);
    }
    memoryTicks = ticks;
    try {
      window.localStorage.setItem(TICK_KEY, JSON.stringify(ticks));
    } catch (e) {
      /* Storage is unavailable; the tick lasts until the page reloads. */
    }
  }

  function slotFor(now) {
    var hour = now.getHours();
    if (hour >= 6 && hour < 12) {
      return 'morning';
    }
    return hour >= 12 && hour < 17 ? 'day' : 'evening';
  }

  function minutesOf(time) {
    return time ? AmbientDisplay.dayPhase.parseTimeToMinutes(time) : -1;
  }

  function formatTime(time, hourFormat) {
    var total = minutesOf(time);
    var hours = Math.floor(total / 60);
    var minutes = AmbientDisplay.providerUtils.pad(total % 60);

    if (total < 0) {
      return '';
    }
    if (hourFormat === '24') {
      return AmbientDisplay.providerUtils.pad(hours) + ':' + minutes;
    }
    return (hours % 12 || 12) + ':' + minutes + (hours < 12 ? ' AM' : ' PM');
  }

  /* Agenda items and calendar events on one day, without duplicates. */
  function itemsOn(config, now, daysAhead) {
    var u = AmbientDisplay.providerUtils;
    var sources = [
      (config.agenda && config.agenda.items) || [],
      (config.calendar && config.calendar.events) || []
    ];
    var result = [];
    var seen = {};
    var i;
    var j;
    var item;
    var key;
    var days;
    var reminder;
    var ticked;

    if (daysAhead === 0 && AmbientDisplay.previewMode && AmbientDisplay.previewMode.isTapPreview()) {
      sources.push([{ type: 'reminder', title: 'Try ticking me', date: 'today' }]);
    }

    for (i = 0; i < sources.length; i++) {
      for (j = 0; j < sources[i].length; j++) {
        item = sources[i][j];
        days = u.daysUntil(item.date, now);
        reminder = item.type === 'reminder';
        ticked = reminder ? tickedOn(item, now) : undefined;

        /* A reminder stays, even overdue, until the day after it is ticked. */
        if (reminder && daysAhead === 0) {
          if (days > 0 || (ticked && ticked !== u.dayIndex(now))) {
            continue;
          }
        } else if (days !== daysAhead || ticked || u.isFinished(item, now)) {
          continue;
        }

        key = String(item.title).toLowerCase() + '|' + (item.time || '');
        if (!seen[key]) {
          seen[key] = true;
          result.push({
            type: item.type || 'appointment',
            title: item.title,
            time: item.time || null,
            date: item.date,
            done: !!ticked
          });
        }
      }
    }

    result.sort(function (a, b) {
      return minutesOf(a.time) - minutesOf(b.time);
    });
    return result;
  }

  /* The next timed item; else one still in progress; else an all-day item. */
  function nextItem(plan, now) {
    var current = AmbientDisplay.dayPhase.minutesNow(now);
    var i;

    plan = plan.filter(function (item) {
      return !item.done;
    });

    for (i = 0; i < plan.length; i++) {
      if (minutesOf(plan[i].time) >= current) {
        return plan[i];
      }
    }
    for (i = plan.length - 1; i >= 0; i--) {
      if (plan[i].time) {
        return plan[i];
      }
    }
    return plan[0] || null;
  }

  /* The one item worth mentioning about tomorrow. */
  function mainItem(items) {
    var i;

    for (i = 0; i < items.length; i++) {
      if (IMPORTANT[items[i].type]) {
        return items[i];
      }
    }
    return items[0] || null;
  }

  function messageFor(config, now, scopes, dated) {
    var messages = config.personalMessages || [];
    var i;
    var j;

    for (i = 0; i < scopes.length; i++) {
      for (j = 0; j < messages.length; j++) {
        if (messages[j].text && messages[j].scope === scopes[i] &&
            (!dated || (messages[j].date && AmbientDisplay.providerUtils.isSameDay(messages[j].date, now)))) {
          return messages[j].text;
        }
      }
    }
    return null;
  }

  function pinnedNotes(config) {
    var notes = config.notes || [];
    var result = [];
    var i;

    for (i = 0; i < notes.length; i++) {
      if (notes[i].pinned && notes[i].text && !notes[i].checked) {
        result.push(notes[i].text);
      }
    }
    return result;
  }

  function currentPhoto(config, now) {
    var photos = (config.photos && config.photos.items) || [];
    var minutes = (config.photos && config.photos.rotationMinutes) ||
      (config.settings && config.settings.photoRotationMinutes) || 30;

    return photos.length
      ? photos[(Math.floor(now.getTime() / (minutes * 60000)) + photoOffset) % photos.length]
      : null;
  }

  function themeFor(config) {
    var preview = AmbientDisplay.previewMode;
    return (preview && preview.getThemeOverride()) || (config.theme && config.theme.name) || 'normal';
  }

  /* Birthdays and anniversaries come round every year. */
  function isOnDay(date, now, yearly) {
    var u = AmbientDisplay.providerUtils;
    var parts = String(date).split('-');

    if (yearly && parts.length === 3) {
      return parseInt(parts[1], 10) === now.getMonth() + 1 && parseInt(parts[2], 10) === now.getDate();
    }
    return !!date && u.isSameDay(date, now);
  }

  function datedMessage(config, now, scope, yearly) {
    var messages = config.personalMessages || [];
    var i;

    for (i = 0; i < messages.length; i++) {
      if (messages[i].scope === scope && messages[i].text && isOnDay(messages[i].date, now, yearly)) {
        return messages[i].text;
      }
    }
    return null;
  }

  /* What to celebrate today, or null. Never ahead of the day itself. */
  function celebration(config, now) {
    var name = (config.user && config.user.name) || '';
    var from = (config.user && config.user.from) || '';
    var types = (config.displayModes && config.displayModes.celebrationTypes) || [];
    var items = (config.agenda && config.agenda.items) || [];
    var birthday = datedMessage(config, now, 'birthday', true);
    var custom;
    var item;
    var i;

    if (AmbientDisplay.previewMode && AmbientDisplay.previewMode.isCelebratePreview()) {
      birthday = birthday || 'Have the best day.';
    }
    if (birthday) {
      return { headline: 'Happy birthday, ' + name + '!', text: birthday, from: from };
    }

    custom = datedMessage(config, now, 'custom', false);

    for (i = 0; i < items.length; i++) {
      item = items[i];
      if (types.indexOf(item.type) !== -1 &&
          isOnDay(item.date, now, item.type !== 'festival')) {
        return {
          headline: item.type === 'birthday' && name &&
            String(item.title).toLowerCase().indexOf(name.toLowerCase()) !== -1
            ? 'Happy birthday, ' + name + '!'
            : item.title,
          text: custom,
          from: custom ? from : ''
        };
      }
    }

    return custom ? { headline: custom, text: null, from: from } : null;
  }

  function build(config, now) {
    var party = celebration(config, now);
    var theme = party ? 'celebrate' : themeFor(config);
    var slot = slotFor(now);
    var plan = itemsOn(config, now, 0);
    var notes = pinnedNotes(config);
    var note = messageFor(config, now, [slot, 'daily']) || notes[0] || null;
    var urgentText = messageFor(config, now, ['deadline', 'appointment'], true);
    var photo = currentPhoto(config, now);
    var important = null;
    var lead;
    var rest = [];
    var bottom = [];
    var quotes = config.quotes || [];
    var quote;
    var i;

    for (i = 0; i < plan.length && !important; i++) {
      if (IMPORTANT[plan[i].type]) {
        important = plan[i];
      }
    }

    if (urgentText) {
      lead = { kind: 'note', text: urgentText };
    } else if (important) {
      lead = { kind: 'event', item: important };
    } else if (theme === 'warm' && note) {
      /* Warm keeps the note in the centre all day. */
      lead = { kind: 'note', text: note };
    } else if (nextItem(plan, now) && slot === 'day') {
      lead = { kind: 'event', item: nextItem(plan, now) };
    } else if (photo && (!nextItem(plan, now) || slot === 'evening')) {
      lead = { kind: 'photo', text: note };
    } else if (note) {
      lead = { kind: 'note', text: note };
    } else {
      lead = nextItem(plan, now) ? { kind: 'event', item: nextItem(plan, now) } : { kind: 'none' };
    }

    for (i = 0; i < plan.length; i++) {
      if (plan[i] !== lead.item) {
        rest.push(plan[i]);
      }
    }

    for (i = 0; i < notes.length; i++) {
      if (notes[i] !== lead.text) {
        bottom.push({ label: 'Note', text: notes[i] });
      }
    }
    if (quotes.length) {
      quote = quotes[AmbientDisplay.providerUtils.dayIndex(now) % quotes.length];
      bottom.push({
        label: 'Quote',
        text: '\u201C' + quote.text + '\u201D' + (quote.author ? ' \u2014 ' + quote.author : '')
      });
    }

    if (party) {
      /* The rest of the day stays visible on the bottom line. */
      bottom = [];
      for (i = 0; i < plan.length; i++) {
        /* The celebrated item is already the headline. */
        if (((config.displayModes && config.displayModes.celebrationTypes) || []).indexOf(plan[i].type) === -1) {
          bottom.push({
            label: 'Today',
            text: plan[i].title + (plan[i].time ? ', ' + formatTime(plan[i].time, config.shell && config.shell.hourFormat) : '')
          });
        }
      }
      return { theme: theme, celebration: party, photo: photo, lines: bottom };
    }

    return {
      theme: theme,
      from: (config.user && config.user.from) || '',
      slot: slot,
      lead: lead,
      rest: rest.slice(0, 3),
      hasPlan: plan.length > 0,
      tomorrow: plan.length ? null : mainItem(itemsOn(config, now, 1)),
      weather: config.weather && config.weather.temperature !== undefined ? config.weather : null,
      photo: photo,
      lines: bottom
    };
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function photoHtml(photo, className) {
    return '<div data-tap="photo" class="' + className + '" style="background-image:url(&quot;' +
      escapeHtml(encodeURI(photo.src)) + '&quot;)"></div>';
  }

  /* Marks a reminder so a tap on it can be traced back. */
  function tickAttribute(item) {
    if (item.type !== 'reminder') {
      return '';
    }
    tickable.push(item);
    return ' data-tap="done" data-index="' + (tickable.length - 1) + '"';
  }

  function eventHtml(item, hourFormat) {
    var time = formatTime(item.time, hourFormat);
    var when = item.type === 'reminder' ? 'Reminder' : 'Today';

    if (time) {
      when += ' at ' + time;
    }

    return '<p class="ambient-day__when">' + when + '</p>' +
      '<p class="ambient-day__headline">' + escapeHtml(item.title) + '</p>' +
      (item.type === 'reminder'
        ? '<p class="ambient-day__done"' + tickAttribute(item) + '>Done</p>'
        : '');
  }

  function leadHtml(model, hourFormat) {
    var lead = model.lead;
    var time;
    var html = '<div class="ambient-day__lead ambient-day__lead--' + lead.kind + '">';

    if (lead.kind === 'event') {
      html += eventHtml(lead.item, hourFormat);
    } else if (lead.kind === 'note') {
      html += '<p data-tap="note" class="ambient-day__message">' + escapeHtml(lead.text) + '</p>';
    } else if (lead.kind === 'photo') {
      html += photoHtml(model.photo, 'ambient-day__big-photo');
      if (lead.text) {
        html += '<p data-tap="note" class="ambient-day__caption">' + escapeHtml(lead.text) + '</p>';
      }
    }

    return html + '</div>';
  }

  function planHtml(model, hourFormat) {
    var title = model.slot === 'evening' ? 'Tonight' : 'Today';
    var html = '<div class="ambient-day__card ambient-day__card--plan"><p class="ambient-day__label">' + title + '</p>';
    var i;
    var time;
    var item;
    var tick;

    for (i = 0; i < model.rest.length; i++) {
      item = model.rest[i];
      time = formatTime(item.time, hourFormat);
      tick = item.type === 'reminder';
      html += '<p class="ambient-day__row' + (tick ? ' ambient-day__row--tick' : '') +
        (item.done ? ' ambient-day__row--done' : '') + '"' + tickAttribute(item) + '>' +
        '<span class="ambient-day__time">' +
        (tick ? (item.done ? '\u2713 ' : '\u25CB ') : '') + (time || (tick ? 'To do' : 'All day')) +
        '</span>' + escapeHtml(item.title) + '</p>';
    }
    if (!model.rest.length) {
      html += '<p class="ambient-day__row">' + (model.hasPlan ? 'Nothing else today' : 'Nothing planned') + '</p>';
    }
    if (model.tomorrow) {
      time = formatTime(model.tomorrow.time, hourFormat);
      html += '<p class="ambient-day__row ambient-day__row--later">Tomorrow: ' +
        escapeHtml(model.tomorrow.title) + (time ? ', ' + time : '') + '</p>';
    }

    return html + '</div>';
  }

  function weatherHtml(weather) {
    var rain = String(weather.condition || '').toLowerCase().indexOf('rain') !== -1;

    return '<div class="ambient-day__card ambient-day__card--weather">' +
      '<p class="ambient-day__label">' + escapeHtml(weather.location || 'Weather') + '</p>' +
      '<p class="ambient-day__temperature">' + escapeHtml(weather.temperature) + '&deg;</p>' +
      '<p class="ambient-day__row">' + escapeHtml(weather.condition || '') + '</p>' +
      (rain ? '<p class="ambient-day__row">Take an umbrella</p>' : '') +
      '</div>';
  }

  /* Warm: a framed photo beside the handwritten note, details underneath. */
  function warmHtml(model, hourFormat) {
    var lead = model.lead;
    var size = lead.text && lead.text.length > 70 ? ' ambient-day__hand--long' : '';
    var html = '<div class="ambient-day__pair">';

    if (model.photo) {
      html += '<div class="ambient-day__frame">' + photoHtml(model.photo, 'ambient-day__framed') +
        (model.photo.caption ? '<p class="ambient-day__framecaption">' + escapeHtml(model.photo.caption) + '</p>' : '') +
        '</div>';
    }

    html += '<div class="ambient-day__words">';
    if (lead.kind === 'event') {
      html += eventHtml(lead.item, hourFormat);
    } else if (lead.text) {
      html += '<p data-tap="note" class="ambient-day__hand' + size + '">' + escapeHtml(lead.text) + '</p>';
      if (model.from) {
        html += '<p class="ambient-day__signature">&mdash; ' + escapeHtml(model.from) + '</p>';
      }
    }
    html += '</div></div><div class="ambient-day__cards">' + planHtml(model, hourFormat);

    if (model.weather) {
      html += weatherHtml(model.weather);
    }

    return html + '</div>';
  }

  /* Still confetti, kept to the edges so it never crosses the text. */
  function confettiHtml() {
    var spots = [[3, 4], [11, 13], [13, 3], [91, 3], [89, 14], [96, 3], [5, 34], [93, 38],
      [2, 62], [97, 66], [9, 84], [17, 93], [83, 90], [92, 80]];
    var html = '';
    var i;

    for (i = 0; i < spots.length; i++) {
      html += '<i class="ambient-day__confetti ambient-day__confetti--' + (i % 3) +
        '" style="left:' + spots[i][0] + '%;top:' + spots[i][1] + '%"></i>';
    }
    return html;
  }

  function celebrateHtml(model) {
    var party = model.celebration;
    var html = '<div class="ambient-day__party">' + confettiHtml() +
      '<p class="ambient-day__cheer">' + escapeHtml(party.headline) + '</p>';

    if (model.photo) {
      html += '<div class="ambient-day__partyframe">' +
        photoHtml(model.photo, 'ambient-day__framed') + '</div>';
    }
    if (party.text) {
      html += '<p data-tap="note" class="ambient-day__wish">' + escapeHtml(party.text) +
        (party.from ? ' <span class="ambient-day__from">&mdash; ' + escapeHtml(party.from) + '</span>' : '') + '</p>';
    }

    return html + '</div>';
  }

  function mainHtml(model, hourFormat) {
    if (model.theme === 'celebrate') {
      return celebrateHtml(model);
    }
    if (model.theme === 'warm') {
      return warmHtml(model, hourFormat);
    }

    var html = leadHtml(model, hourFormat) + '<div class="ambient-day__cards">' + planHtml(model, hourFormat);

    if (model.weather) {
      html += weatherHtml(model.weather);
    }
    if (model.photo && model.lead.kind !== 'photo') {
      html += photoHtml(model.photo, 'ambient-day__card ambient-day__card--photo');
    }

    return html + '</div>';
  }

  function showLine() {
    var line = lines.length ? lines[lineIndex % lines.length] : null;

    if (line && line.label === 'Note') {
      lineEl.setAttribute('data-tap', 'note');
      lineEl.setAttribute('data-text', line.text);
    } else {
      lineEl.removeAttribute('data-tap');
      lineEl.removeAttribute('data-text');
    }

    lineEl.innerHTML = line
      ? '<span class="ambient-day__label">' + line.label + '</span> ' + escapeHtml(line.text)
      : '';
  }

  function stopRotation() {
    if (lineTimer) {
      window.clearInterval(lineTimer);
      lineTimer = null;
    }
    lineKey = '';
  }

  /* Restart only when the list changes, so refreshes keep the position. */
  function setLines(next, ms) {
    var key = JSON.stringify(next);

    if (key === lineKey) {
      return;
    }
    stopRotation();
    lineKey = key;
    lines = next;
    lineIndex = 0;
    showLine();

    if (lines.length > 1) {
      lineTimer = window.setInterval(function () {
        lineIndex += 1;
        showLine();
      }, ms);
    }
  }

  function closeSheet() {
    if (sheetTimer) {
      window.clearTimeout(sheetTimer);
      sheetTimer = null;
    }
    if (sheetEl && sheetEl.parentNode) {
      sheetEl.parentNode.removeChild(sheetEl);
    }
    sheetEl = null;
  }

  /* The tapped note large, with the other notes under it. */
  function openNote(text) {
    var notes = (lastConfig && lastConfig.notes) || [];
    var html = '<p class="ambient-sheet__text">' + escapeHtml(text) + '</p>';
    var others = 0;
    var i;

    closeSheet();
    for (i = 0; i < notes.length && others < 5; i++) {
      if (notes[i].text && notes[i].text !== text) {
        html += (others ? '' : '<p class="ambient-sheet__label">Other notes</p>') +
          '<p class="ambient-sheet__other">' + escapeHtml(notes[i].text) + '</p>';
        others += 1;
      }
    }
    html += '<p class="ambient-sheet__hint">Tap anywhere to close</p>';

    sheetEl = document.createElement('div');
    sheetEl.className = 'ambient-sheet';
    sheetEl.innerHTML = html;
    sheetEl.addEventListener('click', closeSheet, false);
    el.parentNode.appendChild(sheetEl);
    sheetTimer = window.setTimeout(closeSheet, NOTE_CLOSE_MS);
  }

  function handleTap(event) {
    var node = event.target;
    var action;

    while (node && node !== el && !(node.getAttribute && node.getAttribute('data-tap'))) {
      node = node.parentNode;
    }
    if (!node || node === el) {
      return;
    }

    action = node.getAttribute('data-tap');
    if (action === 'photo') {
      photoOffset += 1;
      render(lastConfig, new Date());
    } else if (action === 'done') {
      toggleTick(tickable[Number(node.getAttribute('data-index'))], new Date());
      render(lastConfig, new Date());
    } else if (action === 'note') {
      openNote(node.getAttribute('data-text') || noteText(node));
    }
  }

  /* The note itself, without the signature. */
  function noteText(node) {
    return node.firstChild ? node.firstChild.textContent : '';
  }

  function mount(container) {
    el = document.createElement('main');
    el.className = 'ambient-day';
    mainEl = document.createElement('div');
    mainEl.className = 'ambient-day__main';
    lineEl = document.createElement('p');
    lineEl.className = 'ambient-day__line';
    el.appendChild(mainEl);
    el.appendChild(lineEl);
    el.addEventListener('click', handleTap, false);
    container.appendChild(el);
  }

  function render(config, now) {
    var model = build(config, now);

    lastConfig = config;
    tickable = [];
    var html = mainHtml(model, config.shell && config.shell.hourFormat);

    el.style.display = '';
    el.className = 'ambient-day ambient-day--' + model.theme;
    setPageTheme(model.theme);
    if (html !== lastHtml) {
      mainEl.innerHTML = html;
      lastHtml = html;
    }
    setLines(model.lines, (config.settings && config.settings.ambientRotationMs) || 45000);
  }

  /* The background and header colours live on <html>. */
  function setPageTheme(theme) {
    var html = document.documentElement;
    html.className = html.className.replace(/\s*ambient-theme-(warm|celebrate)/g, '') +
      (theme === 'warm' || theme === 'celebrate' ? ' ambient-theme-' + theme : '');
  }

  function hide() {
    if (el) {
      closeSheet();
      setPageTheme(null);
      el.style.display = 'none';
    }
  }

  function destroy() {
    hide();
    stopRotation();
    if (el && el.parentNode) {
      el.parentNode.removeChild(el);
    }
    el = null;
    mainEl = null;
    lineEl = null;
    lastHtml = '';
    lines = [];
  }

  return {
    build: build,
    celebration: celebration,
    tickedOn: tickedOn,
    toggleTick: toggleTick,
    mount: mount,
    render: render,
    hide: hide,
    destroy: destroy
  };
}());
