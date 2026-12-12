/* Хранилище системных настроек (сохраняются в localStorage) */
'use strict';

const Store = (() => {
  const KEY = 'w12.settings';
  const defaults = {
    // Персонализация
    theme: 'light',             // dark | light | auto
    accent: '#2f6b3c',
    accentAuto: false,
    wallpaper: 'windowsfx',
    customWallpaper: null,
    transparency: true,
    animations: true,
    accentTitlebars: false,
    // Панель задач
    taskbarAlign: 'center',     // center | left
    taskbarAutoHide: false,
    showWidgetsBtn: true,
    showSearchBtn: true,
    showTaskViewBtn: true,
    showSeconds: false,
    pinned: ['explorer', 'browser', 'lexicon', 'tabs', 'photos', 'settings'],
    // Пуск
    startPinned: ['explorer', 'browser', 'lexicon', 'tabs', 'photostore', 'winarch', 'fxplayer', 'reminders', 'things', 'timematrix', 'pdf', 'photos', 'settings', 'notepad', 'calculator', 'paint', 'terminal', 'music', 'clock', 'calendar', 'weather', 'taskmgr', 'camera', 'assistant', 'minesweeper', 'game2048', 'doom'],
    showRecommended: true,
    // Рабочий стол
    desktopIcons: true,
    desktopIconSize: 'medium',   // small | medium | large
    desktopSort: 'none',
    iconPositions: {},
    showExtensions: false,
    showHidden: false,
    explorerView: 'grid',
    // Учётная запись
    userName: 'Пользователь',
    avatar: null,
    avatarColor: '#2f6b3c',
    password: '',
    lockOnStart: false,
    lockTimeout: 0,
    // Система
    deviceName: 'WINDOWSFX',
    brightness: 100,
    nightLight: false,
    nightLightStrength: 40,
    textScale: 100,
    highContrast: false,
    volume: 70,
    muted: false,
    sounds: true,
    dnd: false,
    toasts: true,
    wifi: true,
    bluetooth: true,
    airplane: false,
    batterySaver: false,
    clock24: true,
    weatherCity: 'Москва',
    weatherUnits: 'C',
    startupApps: [],
    defaultApps: { text: 'notepad', image: 'photos', audio: 'music', html: 'browser', pdf: 'pdf', doc: 'lexicon', sheet: 'tabs', psd: 'photostore', archive: 'winarch', video: 'fxplayer' },
    androidWindows: true,
    kbdLangs: ['en', 'ru'],
    kbdHotkey: 'alt+shift',
    kbdFollowAndroid: true,
    immersive: true,
    uiScale: 100,
    lastUpdateCheck: 0,
    firstRun: true,
    btDevices: [
      { name: 'Наушники Aurora Buds', type: 'audio', connected: true },
      { name: 'Мышь Nova Mouse', type: 'mouse', connected: true },
      { name: 'Клавиатура Keys Pro', type: 'keyboard', connected: false },
    ],
  };

  let data;
  try { data = { ...defaults, ...(JSON.parse(localStorage.getItem(KEY)) || {}) }; }
  catch { data = { ...defaults }; }
  // Prism → Photostore (0.4); новые типы файлов по умолчанию
  (function migrate() {
    const ren = a => Array.isArray(a) ? [...new Set(a.map(x => x === 'prism' ? 'photostore' : x))] : a;
    for (const k of ['pinned', 'startPinned', 'startupApps']) data[k] = ren(data[k]);
    data.defaultApps = { ...defaults.defaultApps, ...(data.defaultApps || {}) };
    if (data.defaultApps.psd === 'prism') data.defaultApps.psd = 'photostore';
    if (Array.isArray(data.startPinned)) for (const id of ['winarch', 'fxplayer', 'reminders', 'things', 'lines', 'timematrix']) if (!data.startPinned.includes(id) && !(data.migrated || []).includes(id)) data.startPinned.push(id);
    if (!(data.migrated || []).includes('claude-design')) {
      if (!data.accent || data.accent.toLowerCase() === '#7c6cff') data.accent = defaults.accent;
      if (!data.wallpaper || data.wallpaper === 'fx') data.wallpaper = defaults.wallpaper;
      if (!data.avatarColor || data.avatarColor.toLowerCase() === '#7a5cff') data.avatarColor = defaults.avatarColor;
    }
    // WindowsFX (Windows 11 + зелёная палитра): заменяем оформление Claude, если пользователь его не менял
    if (!(data.migrated || []).includes('windowsfx-green')) {
      if (!data.accent || ['#d97757', '#c15f3c'].includes(data.accent.toLowerCase())) data.accent = defaults.accent;
      if (!data.wallpaper || ['claude', 'clay', 'parchment'].includes(data.wallpaper)) data.wallpaper = defaults.wallpaper;
      if (!data.avatarColor || data.avatarColor.toLowerCase() === '#d97757') data.avatarColor = defaults.avatarColor;
    }
    data.migrated = [...new Set([...(data.migrated || []), 'windowsfx-green', 'claude-design', 'winarch', 'fxplayer', 'reminders', 'things', 'lines', 'timematrix'])];
  })();

  const em = new Emitter();
  let frozen = false;
  const save = debounce(() => {
    if (frozen) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch (e) {
      // Скорее всего, слишком большие пользовательские обои
      console.warn(e);
      if (data.customWallpaper) {
        data.customWallpaper = null;
        if (data.wallpaper === 'custom') data.wallpaper = 'windowsfx';
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
        typeof UI !== 'undefined' && UI.notify({ title: 'Не удалось сохранить обои', body: 'Изображение слишком большое для хранилища браузера.', icon: 'settings' });
      }
    }
  }, 150);

  return {
    defaults,
    get(k) { return data[k]; },
    set(k, v) {
      if (typeof v !== 'object' && data[k] === v) return;
      data[k] = v;
      save();
      em.emit(k, v);
      em.emit('*', k, v);
    },
    /** Изменить объект/массив по месту и уведомить подписчиков */
    update(k, fn) {
      const v = structuredClone(data[k]);
      const r = fn(v);
      this.set(k, r === undefined ? v : r);
    },
    on(k, fn) { return em.on(k, fn); },
    all() { return { ...data }; },
    flush() { if (frozen) return; try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {} },
    resetAll() {
      frozen = true;
      typeof FS !== 'undefined' && FS.freeze();
      Object.keys(localStorage).filter(k => k.startsWith('w12.')).forEach(k => localStorage.removeItem(k));
    },
  };
})();
