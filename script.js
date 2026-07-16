const MODE_COLORS = { work: '#e8604c', short: '#4caf82', long: '#4c7de8' };
const MODE_NAMES = { work: '作業', short: '小休憩', long: '長休憩' };
const CIRCUMFERENCE = 2 * Math.PI * 140;

const el = (id) => document.getElementById(id);
const timeEl = el('time');
const ringProgress = document.querySelector('.ring-progress');
const startPauseBtn = el('startPauseBtn');
const resetBtn = el('resetBtn');
const skipBtn = el('skipBtn');
const sessionCountEl = el('sessionCount');
const focusMinutesEl = el('focusMinutes');
const taskLabel = el('taskLabel');
const logEl = el('log');
const workMinInput = el('workMin');
const shortMinInput = el('shortMin');
const longMinInput = el('longMin');
const longEveryInput = el('longEvery');
const soundToggle = el('soundToggle');
const modeButtons = document.querySelectorAll('.mode-btn');

let mode = 'work';
let running = false;
let totalSeconds = getDurationFor('work');
let remainingSeconds = totalSeconds;
let intervalId = null;
let completedSessions = 0;
let focusMinutes = 0;

function getDurationFor(m) {
  const map = { work: workMinInput, short: shortMinInput, long: longMinInput };
  return Math.max(1, parseInt(map[m].value, 10) || 1) * 60;
}

function formatTime(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = Math.floor(sec % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function render() {
  timeEl.textContent = formatTime(remainingSeconds);
  const ratio = remainingSeconds / totalSeconds;
  ringProgress.style.strokeDashoffset = CIRCUMFERENCE * (1 - ratio);
  document.title = `${formatTime(remainingSeconds)} - ${MODE_NAMES[mode]}`;
}

function setMode(newMode, resetTimer = true) {
  mode = newMode;
  document.documentElement.style.setProperty('--accent', MODE_COLORS[mode]);
  modeButtons.forEach(btn => btn.classList.toggle('active', btn.dataset.mode === mode));
  if (resetTimer) {
    pause();
    totalSeconds = getDurationFor(mode);
    remainingSeconds = totalSeconds;
  }
  render();
}

function start() {
  if (running) return;
  running = true;
  startPauseBtn.textContent = '一時停止';
  intervalId = setInterval(tick, 1000);
}

function pause() {
  running = false;
  startPauseBtn.textContent = '開始';
  clearInterval(intervalId);
}

function reset() {
  pause();
  totalSeconds = getDurationFor(mode);
  remainingSeconds = totalSeconds;
  render();
}

function tick() {
  remainingSeconds -= 1;
  if (remainingSeconds <= 0) {
    finishSession();
    return;
  }
  render();
}

function addLog(text) {
  const li = document.createElement('li');
  const now = new Date();
  const stamp = now.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
  li.textContent = `${stamp} ${text}`;
  logEl.prepend(li);
  while (logEl.children.length > 8) logEl.removeChild(logEl.lastChild);
}

function playChime() {
  if (!soundToggle.checked) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.18 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.18 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.18);
      osc.stop(now + i * 0.18 + 0.4);
    });
  } catch (e) { /* audio unsupported */ }
}

function notify(text) {
  if (Notification && Notification.permission === 'granted') {
    new Notification('ポモドーロタイマー', { body: text });
  }
}

function finishSession() {
  pause();
  playChime();

  const label = taskLabel.value.trim();
  if (mode === 'work') {
    completedSessions += 1;
    focusMinutes += getDurationFor('work') / 60;
    sessionCountEl.textContent = completedSessions;
    focusMinutesEl.textContent = focusMinutes;
    addLog(`完了: ${label || '作業'} (${MODE_NAMES.work})`);
    notify(`${label || '作業'} が完了しました。休憩しましょう。`);

    const longEvery = Math.max(2, parseInt(longEveryInput.value, 10) || 4);
    const nextMode = completedSessions % longEvery === 0 ? 'long' : 'short';
    setMode(nextMode);
  } else {
    addLog(`${MODE_NAMES[mode]} 終了`);
    notify('休憩終了。作業を再開しましょう。');
    setMode('work');
  }
  render();
}

modeButtons.forEach(btn => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

startPauseBtn.addEventListener('click', () => {
  running ? pause() : start();
});

resetBtn.addEventListener('click', reset);

skipBtn.addEventListener('click', finishSession);

[workMinInput, shortMinInput, longMinInput].forEach(input => {
  input.addEventListener('change', () => {
    if (!running) {
      totalSeconds = getDurationFor(mode);
      remainingSeconds = totalSeconds;
      render();
    }
  });
});

if (window.Notification && Notification.permission === 'default') {
  document.addEventListener('click', () => Notification.requestPermission(), { once: true });
}

setMode('work', true);
