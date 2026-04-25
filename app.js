// ============================================================
//  SPINQUEST — Main Application
// ============================================================

/* ---- State ---- */
const state = {
  role: null,       // 'host' | 'player'
  roomCode: null,
  playerName: null,
  playerId: null,
  questions: [],
  currentQuestionIndex: -1,
  questionType: 'multiple',
  prizeData: { title: '', desc: '', imgBase64: '' },
  pollVotes: {},
  answerTimer: null,
  wheelSpinning: false,
};

/* ---- Firebase refs ---- */
const ref = path => db.ref(path);
const roomRef = () => ref(`rooms/${state.roomCode}`);

/* ---- Colour helpers ---- */
const WHEEL_COLORS = [
  '#7c5cfc','#f59e0b','#34d399','#f87171','#60a5fa',
  '#fb923c','#a78bfa','#4ade80','#f472b6','#38bdf8',
  '#facc15','#818cf8','#2dd4bf','#fb7185','#c084fc'
];
const AVATAR_COLORS = ['#7c5cfc','#f59e0b','#34d399','#f87171','#60a5fa','#fb923c','#f472b6'];
function avatarColor(name) { return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length]; }

/* ================================================================
   INIT
================================================================ */
window.addEventListener('DOMContentLoaded', () => {
  generateStars();
  setupTheme();
  setupLobby();
  checkUrlJoin();
});

function generateStars() {
  const wrap = document.getElementById('stars');
  for (let i = 0; i < 80; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    const size = Math.random() * 2 + 1;
    s.style.cssText = `
      width:${size}px; height:${size}px;
      left:${Math.random()*100}%; top:${Math.random()*100}%;
      --d:${2+Math.random()*4}s; --delay:${Math.random()*5}s;
      opacity:${Math.random()*0.5+0.1};
    `;
    wrap.appendChild(s);
  }
}

/* ================================================================
   THEME
================================================================ */
function setupTheme() {
  const saved = localStorage.getItem('sq-theme') || 'dark';
  document.body.dataset.theme = saved;
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
    document.body.dataset.theme = next;
    localStorage.setItem('sq-theme', next);
  });
}

/* ================================================================
   LOBBY
================================================================ */
function setupLobby() {
  document.getElementById('btn-host').addEventListener('click', startHostFlow);
  document.getElementById('btn-join').addEventListener('click', () => {
    document.getElementById('join-form').classList.remove('hidden');
    document.getElementById('btn-host').classList.add('hidden');
    document.getElementById('btn-join').classList.add('hidden');
  });
  document.getElementById('btn-back-lobby').addEventListener('click', () => {
    document.getElementById('join-form').classList.add('hidden');
    document.getElementById('btn-host').classList.remove('hidden');
    document.getElementById('btn-join').classList.remove('hidden');
  });
  document.getElementById('btn-join-confirm').addEventListener('click', doJoin);
  document.getElementById('join-code').addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('join-name').focus();
  });
  document.getElementById('join-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') doJoin();
  });
}

function checkUrlJoin() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room');
  if (code) {
    document.getElementById('join-code').value = code.toUpperCase();
    document.getElementById('join-form').classList.remove('hidden');
    document.getElementById('btn-host').classList.add('hidden');
    document.getElementById('btn-join').classList.add('hidden');
    setTimeout(() => document.getElementById('join-name').focus(), 400);
  }
}

/* ================================================================
   HOST FLOW
================================================================ */
async function startHostFlow() {
  const code = generateCode();
  state.roomCode = code;
  state.role = 'host';

  // Create room in Firebase
  await roomRef().set({
    code,
    status: 'waiting',
    createdAt: Date.now(),
    currentQuestion: -1,
    spinResult: null,
    gameEvent: null,
  });

  // Show setup screen
  showScreen('screen-setup');
  document.getElementById('room-code-display').textContent = code;
  const shareUrl = `${location.origin}${location.pathname}?room=${code}`;
  document.getElementById('share-url').textContent = shareUrl;
  document.getElementById('site-url-hint').textContent = location.hostname;
  document.getElementById('code-hint').textContent = code;

  setupSetupScreen();
  listenPlayers();
}

function setupSetupScreen() {
  // Tabs
  document.querySelectorAll('.tab').forEach(t => {
    t.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(x => x.classList.remove('active'));
      t.classList.add('active');
      document.getElementById(`tab-${t.dataset.tab}`).classList.add('active');
    });
  });

  // Back
  document.getElementById('btn-back-setup').addEventListener('click', () => {
    roomRef().remove();
    showScreen('screen-lobby');
  });

  // Question type selector
  document.querySelectorAll('.qtype').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.qtype').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');
      state.questionType = btn.dataset.type;
      updateQFormUI(btn.dataset.type);
    });
  });

  // Add question
  document.getElementById('btn-add-question').addEventListener('click', addQuestion);

  // Prize upload
  const prizeDrop = document.getElementById('prize-drop');
  const prizeInput = document.getElementById('prize-img-input');
  prizeDrop.addEventListener('click', () => prizeInput.click());
  prizeDrop.addEventListener('dragover', e => { e.preventDefault(); prizeDrop.style.borderColor = 'var(--accent)'; });
  prizeDrop.addEventListener('dragleave', () => prizeDrop.style.borderColor = '');
  prizeDrop.addEventListener('drop', e => { e.preventDefault(); handlePrizeImage(e.dataTransfer.files[0]); });
  prizeInput.addEventListener('change', e => handlePrizeImage(e.target.files[0]));

  // Copy link
  document.getElementById('btn-copy-link').addEventListener('click', () => {
    const url = document.getElementById('share-url').textContent;
    navigator.clipboard.writeText(url).then(() => {
      const btn = document.getElementById('btn-copy-link');
      btn.textContent = 'Copied!';
      setTimeout(() => btn.textContent = 'Copy', 2000);
    });
  });

  // Launch
  document.getElementById('btn-launch-game').addEventListener('click', launchGame);
}

function updateQFormUI(type) {
  const opts = document.getElementById('q-options-wrap');
  if (type === 'multiple') {
    opts.innerHTML = ['A','B','C','D'].map((l,i) => `
      <div class="option-row">
        <span class="opt-label">${l}</span>
        <input type="text" class="opt-input" placeholder="Option ${l}" data-opt="${i}">
        <label class="correct-label"><input type="radio" name="correct" value="${i}"> Correct</label>
      </div>`).join('');
  } else if (type === 'truefalse') {
    opts.innerHTML = `
      <div class="option-row" style="gap:16px; justify-content: center;">
        <label class="correct-label" style="font-size:16px;">
          <input type="radio" name="correct" value="0" checked> <span style="color:var(--green); font-weight:700;">✓ True is correct</span>
        </label>
        <label class="correct-label" style="font-size:16px;">
          <input type="radio" name="correct" value="1"> <span style="color:var(--red); font-weight:700;">✗ False is correct</span>
        </label>
      </div>`;
  } else {
    opts.innerHTML = ['A','B','C','D'].map((l,i) => `
      <div class="option-row">
        <span class="opt-label">${l}</span>
        <input type="text" class="opt-input" placeholder="Poll option ${l}" data-opt="${i}">
      </div>`).join('');
  }
}

function addQuestion() {
  const text = document.getElementById('q-text').value.trim();
  if (!text) { alert('Please enter a question.'); return; }

  const type = state.questionType;
  let options = [], correctIndex = -1;

  if (type === 'multiple') {
    options = Array.from(document.querySelectorAll('.opt-input')).map(i => i.value.trim()).filter(Boolean);
    if (options.length < 2) { alert('Add at least 2 options.'); return; }
    const correctRadio = document.querySelector('input[name="correct"]:checked');
    correctIndex = correctRadio ? parseInt(correctRadio.value) : 0;
  } else if (type === 'truefalse') {
    options = ['True', 'False'];
    const correctRadio = document.querySelector('input[name="correct"]:checked');
    correctIndex = correctRadio ? parseInt(correctRadio.value) : 0;
  } else {
    options = Array.from(document.querySelectorAll('.opt-input')).map(i => i.value.trim()).filter(Boolean);
    if (options.length < 2) { alert('Add at least 2 poll options.'); return; }
    correctIndex = -1;
  }

  const weight = parseInt(document.getElementById('q-weight').value);
  const q = { text, type, options, correctIndex, weight, id: Date.now() };
  state.questions.push(q);
  renderQuestionList();
  document.getElementById('q-text').value = '';
  document.querySelectorAll('.opt-input').forEach(i => i.value = '');
}

function renderQuestionList() {
  const list = document.getElementById('question-list');
  if (!state.questions.length) {
    list.innerHTML = '<div class="empty-state">No questions yet. Add one above!</div>';
    return;
  }
  list.innerHTML = state.questions.map((q,i) => `
    <div class="q-item" data-id="${q.id}">
      <div class="q-num-badge">${i+1}</div>
      <div style="flex:1">
        <div class="q-item-text">${q.text}</div>
        <div class="q-item-type">${q.type === 'multiple' ? '4-choice' : q.type === 'truefalse' ? 'true/false' : 'poll'} · +${q.weight} entries if correct</div>
      </div>
      <button class="q-delete" data-id="${q.id}">✕</button>
    </div>
  `).join('');
  list.querySelectorAll('.q-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      state.questions = state.questions.filter(q => q.id !== parseInt(btn.dataset.id));
      renderQuestionList();
    });
  });
}

function handlePrizeImage(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    state.prizeData.imgBase64 = e.target.result;
    document.getElementById('prize-preview').src = e.target.result;
    document.getElementById('prize-preview').classList.remove('hidden');
    document.getElementById('prize-drop').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

async function launchGame() {
  state.prizeData.title = document.getElementById('prize-title').value.trim();
  state.prizeData.desc = document.getElementById('prize-desc').value.trim();

  if (!state.questions.length && !confirm('No questions added. Launch anyway (wheel only)?')) return;

  await roomRef().update({
    status: 'active',
    questions: state.questions,
    prize: { title: state.prizeData.title, desc: state.prizeData.desc, img: state.prizeData.imgBase64 },
    currentQuestion: -1,
  });

  showScreen('screen-game');
  setupGameScreen();
  listenGameEvents();
}

/* ================================================================
   JOIN FLOW
================================================================ */
async function doJoin() {
  const code = document.getElementById('join-code').value.trim().toUpperCase();
  const name = document.getElementById('join-name').value.trim();
  if (!code || !name) { alert('Enter both a room code and your name.'); return; }

  const snap = await ref(`rooms/${code}`).get();
  if (!snap.exists()) { alert('Room not found. Check the code!'); return; }
  if (snap.val().status === 'ended') { alert('This game has ended.'); return; }

  state.roomCode = code;
  state.playerName = name;
  state.playerId = `p_${Date.now()}_${Math.random().toString(36).slice(2,6)}`;
  state.role = 'player';

  await ref(`rooms/${code}/players/${state.playerId}`).set({
    name,
    entries: 1,
    score: 0,
    joinedAt: Date.now(),
    answer: null,
  });

  // Clean up on disconnect
  ref(`rooms/${code}/players/${state.playerId}`).onDisconnect().remove();

  showScreen('screen-player');
  document.getElementById('player-room-code').textContent = code;
  document.getElementById('player-name-display').textContent = name;
  listenAsPlayer();
}

/* ================================================================
   LISTEN TO PLAYERS (host side)
================================================================ */
function listenPlayers() {
  ref(`rooms/${state.roomCode}/players`).on('value', snap => {
    const players = snap.val() || {};
    renderPlayersWaiting(players);
    if (document.getElementById('screen-game').classList.contains('active')) {
      renderSidebarPlayers(players);
    }
  });
}

function renderPlayersWaiting(players) {
  const wrap = document.getElementById('players-waiting');
  const list = Object.values(players);
  if (!list.length) {
    wrap.innerHTML = '<div class="empty-state">Waiting for players to join...</div>';
    return;
  }
  wrap.innerHTML = list.map(p => `
    <div class="player-chip">
      <div class="player-dot"></div>
      ${p.name}
      <span class="player-entries-badge">${p.entries}x</span>
    </div>
  `).join('');
}

function renderSidebarPlayers(players) {
  const wrap = document.getElementById('sidebar-players');
  const list = Object.values(players).sort((a,b) => b.entries - a.entries);
  if (!list.length) {
    wrap.innerHTML = '<div class="empty-state" style="font-size:13px;">No players yet</div>';
    return;
  }
  wrap.innerHTML = list.map(p => `
    <div class="sidebar-player">
      <div class="avatar" style="background:${avatarColor(p.name)}">${p.name[0].toUpperCase()}</div>
      <div class="player-info">
        <div class="player-name">${p.name}</div>
        <div class="player-score">Score: ${p.score || 0}</div>
      </div>
      <div class="entries-pill">${p.entries}x</div>
    </div>
  `).join('');
}

/* ================================================================
   GAME SCREEN (Host Controls)
================================================================ */
function setupGameScreen() {
  document.getElementById('game-room-code').textContent = state.roomCode;

  // initial player render
  ref(`rooms/${state.roomCode}/players`).get().then(snap => {
    renderSidebarPlayers(snap.val() || {});
  });

  document.getElementById('btn-next-question').addEventListener('click', sendNextQuestion);
  document.getElementById('btn-do-spin').addEventListener('click', doSpin);
  document.getElementById('btn-show-prize').addEventListener('click', showPrizeReveal);
  document.getElementById('btn-play-again').addEventListener('click', playAgain);
}

function listenGameEvents() {
  roomRef().on('value', snap => {
    const room = snap.val();
    if (!room) return;
    renderSidebarPlayers(room.players || {});
    if (room.spinResult && !state.wheelSpinning) {
      // host already drove the spin; just render winner
    }
  });
}

let questionTimer = null;
const QUESTION_TIME = 20; // seconds

async function sendNextQuestion() {
  state.currentQuestionIndex++;
  if (state.currentQuestionIndex >= state.questions.length) {
    alert('All questions done! You can spin the wheel now.');
    state.currentQuestionIndex = state.questions.length - 1;
    return;
  }
  const q = state.questions[state.currentQuestionIndex];
  state.pollVotes = {};

  // Clear previous answers
  const playersSnap = await ref(`rooms/${state.roomCode}/players`).get();
  const updates = {};
  Object.keys(playersSnap.val() || {}).forEach(pid => {
    updates[`players/${pid}/answer`] = null;
  });
  await roomRef().update({ ...updates, currentQuestion: state.currentQuestionIndex, gameEvent: { type: 'question', questionIndex: state.currentQuestionIndex } });

  showHostQuestion(q);
  startQuestionTimer(q);
}

function showHostQuestion(q) {
  const display = document.getElementById('question-display');
  const wheelWrap = document.getElementById('wheel-wrap');
  display.classList.remove('hidden');
  wheelWrap.style.display = 'none';
  document.getElementById('answer-reveal').classList.add('hidden');
  document.getElementById('answer-stats').innerHTML = '';

  document.getElementById('q-num').textContent = `Q${state.currentQuestionIndex + 1}`;
  document.getElementById('q-total').textContent = state.questions.length;
  document.getElementById('q-text-display').textContent = q.text;

  const optWrap = document.getElementById('q-options-display');
  if (q.type === 'truefalse') {
    optWrap.innerHTML = `
      <div class="tf-btn true-btn" style="cursor:default;">✓ True</div>
      <div class="tf-btn false-btn" style="cursor:default;">✗ False</div>`;
  } else {
    optWrap.innerHTML = q.options.map((o,i) => `
      <div class="q-option" style="cursor:default;">
        <span class="opt-letter">${'ABCD'[i]}</span> ${o}
      </div>`).join('');
  }
  document.getElementById('q-timer-fill').style.width = '100%';
  document.getElementById('q-timer-fill').classList.remove('warning');
}

function startQuestionTimer(q) {
  if (questionTimer) clearInterval(questionTimer);
  let elapsed = 0;
  const fill = document.getElementById('q-timer-fill');
  questionTimer = setInterval(async () => {
    elapsed++;
    const pct = Math.max(0, 100 - (elapsed / QUESTION_TIME) * 100);
    fill.style.width = pct + '%';
    if (pct < 30) fill.classList.add('warning');
    if (elapsed >= QUESTION_TIME) {
      clearInterval(questionTimer);
      await revealAnswer(q);
    }
  }, 1000);
}

async function revealAnswer(q) {
  // Update entries based on correct answers
  const snap = await ref(`rooms/${state.roomCode}/players`).get();
  const players = snap.val() || {};
  const updates = {};
  let correct = 0, wrong = 0;

  Object.entries(players).forEach(([pid, p]) => {
    if (q.type === 'poll') return;
    if (p.answer !== null && p.answer !== undefined) {
      if (parseInt(p.answer) === q.correctIndex) {
        updates[`players/${pid}/entries`] = (p.entries || 1) + (q.weight || 1);
        updates[`players/${pid}/score`] = (p.score || 0) + 100;
        correct++;
      } else {
        wrong++;
      }
    }
  });

  if (Object.keys(updates).length) await roomRef().update(updates);

  if (q.type !== 'poll') {
    const reveal = document.getElementById('answer-reveal');
    reveal.classList.remove('hidden');
    reveal.textContent = `✓ Correct: ${q.options[q.correctIndex]}  —  ${correct} got it right!`;
  }

  // Show answer highlight on options
  const opts = document.querySelectorAll('#q-options-display .q-option');
  opts.forEach((el, i) => {
    if (i === q.correctIndex) el.classList.add('correct');
  });

  // Show stats bars
  renderAnswerStats(players, q);

  // Tell players to reveal
  await roomRef().update({ gameEvent: { type: 'reveal', questionIndex: state.currentQuestionIndex } });
}

function renderAnswerStats(players, q) {
  const stats = {};
  q.options.forEach((o,i) => stats[i] = 0);
  Object.values(players).forEach(p => {
    if (p.answer !== null && p.answer !== undefined) stats[p.answer] = (stats[p.answer] || 0) + 1;
  });
  const total = Object.values(stats).reduce((a,b) => a+b, 0) || 1;
  const wrap = document.getElementById('answer-stats');
  wrap.innerHTML = q.options.map((o,i) => `
    <div class="stat-bar-wrap">
      <div class="stat-bar-label">${o}</div>
      <div class="stat-bar" style="width:${Math.round(stats[i]/total*100)}%; background:${i===q.correctIndex && q.type!=='poll'?'var(--green)':'var(--accent)'}"></div>
      <div style="font-size:11px;color:var(--text3);margin-top:2px;">${stats[i]} votes</div>
    </div>
  `).join('');
}

/* ================================================================
   WHEEL
================================================================ */
async function doSpin() {
  if (state.wheelSpinning) return;
  const snap = await ref(`rooms/${state.roomCode}/players`).get();
  const players = snap.val() || {};
  const playerList = Object.values(players);
  if (!playerList.length) { alert('No players in the room!'); return; }

  // Hide question, show wheel
  document.getElementById('question-display').classList.add('hidden');
  document.getElementById('wheel-wrap').style.display = 'flex';
  if (questionTimer) { clearInterval(questionTimer); questionTimer = null; }

  // Build weighted entries
  const entries = [];
  playerList.forEach(p => {
    for (let i = 0; i < (p.entries || 1); i++) entries.push(p.name);
  });

  const winner = entries[Math.floor(Math.random() * entries.length)];
  state.wheelSpinning = true;
  spinWheel(playerList, winner, async () => {
    state.wheelSpinning = false;
    await roomRef().update({ spinResult: winner, gameEvent: { type: 'spinResult', winner } });
    document.getElementById('btn-show-prize').classList.remove('hidden');
    showToast(`🎉 ${winner} wins the spin!`);
  });
}

const CANVAS_SIZE = 420;
let wheelAngle = 0;

function spinWheel(players, winner, onDone) {
  const canvas = document.getElementById('wheelCanvas');
  const ctx = canvas.getContext('2d');
  const sz = CANVAS_SIZE;
  const cx = sz / 2, cy = sz / 2, r = sz / 2 - 4;

  // Build unique player segments (weighted)
  const uniqueNames = [...new Set(players.map(p => p.name))];
  const n = uniqueNames.length;
  const arc = (2 * Math.PI) / n;

  // Find winner index
  const winnerIdx = uniqueNames.indexOf(winner);

  // Calculate target angle so winner lands under pointer (top = 0 deg, pointer at top)
  // pointer is at top (angle = -π/2), winner segment center should land there
  const winnerCenter = winnerIdx * arc + arc / 2;
  const extraSpins = (6 + Math.floor(Math.random() * 4)) * 2 * Math.PI;
  const targetAngle = extraSpins + (Math.PI * 1.5 - winnerCenter - wheelAngle % (2 * Math.PI) + 2 * Math.PI * 2);

  const duration = 4000 + Math.random() * 1500;
  const startAngle = wheelAngle;
  const startTime = performance.now();

  canvas.classList.add('spinning');

  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }

  function frame(now) {
    const t = Math.min((now - startTime) / duration, 1);
    wheelAngle = startAngle + easeOut(t) * targetAngle;
    drawWheel(ctx, uniqueNames, wheelAngle, sz, cx, cy, r);
    if (t < 1) {
      requestAnimationFrame(frame);
    } else {
      canvas.classList.remove('spinning');
      onDone();
    }
  }
  requestAnimationFrame(frame);
}

function drawWheel(ctx, names, angle, sz, cx, cy, r) {
  ctx.clearRect(0, 0, sz, sz);
  const n = names.length || 1;
  const arc = (2 * Math.PI) / n;

  // Draw outer glow ring
  const grd = ctx.createRadialGradient(cx, cy, r - 8, cx, cy, r + 2);
  grd.addColorStop(0, 'transparent');
  grd.addColorStop(1, 'rgba(124,92,252,0.2)');
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, 2 * Math.PI);
  ctx.fillStyle = grd;
  ctx.fill();

  for (let i = 0; i < n; i++) {
    const startA = angle + i * arc;
    const endA = angle + (i + 1) * arc;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startA, endA);
    ctx.closePath();
    ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Text
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(startA + arc / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = `bold ${Math.min(14, Math.floor(200 / n) + 2)}px 'Syne', sans-serif`;
    const label = names[i].length > 12 ? names[i].slice(0, 11) + '…' : names[i];
    ctx.fillText(label, r - 14, 5);
    ctx.restore();
  }

  // Center disc
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, 2 * Math.PI);
  ctx.fillStyle = '#0a0a12';
  ctx.fill();
  ctx.strokeStyle = 'var(--accent, #7c5cfc)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawInitialWheel(players) {
  const canvas = document.getElementById('wheelCanvas');
  const ctx = canvas.getContext('2d');
  const sz = CANVAS_SIZE;
  const names = players.length ? players.map(p => p.name) : ['?'];
  drawWheel(ctx, names, 0, sz, sz/2, sz/2, sz/2 - 4);
}

/* ================================================================
   PRIZE REVEAL
================================================================ */
function showPrizeReveal() {
  roomRef().update({ gameEvent: { type: 'prize' } });
  showPrizeScreen(state.prizeData.title, state.prizeData.desc, state.prizeData.imgBase64, null);
}

async function showPrizeScreen(title, desc, img, winnerName) {
  showScreen('screen-prize');
  if (winnerName) document.getElementById('winner-name-display').textContent = winnerName;
  else {
    // get from firebase
    const snap = await ref(`rooms/${state.roomCode}/spinResult`).get();
    document.getElementById('winner-name-display').textContent = snap.val() || 'Winner!';
  }
  document.getElementById('reveal-prize-title').textContent = title || 'You won!';
  document.getElementById('reveal-prize-desc').textContent = desc || '';
  const revealImg = document.getElementById('reveal-prize-img');
  if (img) { revealImg.src = img; revealImg.classList.remove('hidden'); }
  else revealImg.classList.add('hidden');
  launchConfetti();
}

function launchConfetti() {
  const wrap = document.getElementById('confetti-wrap');
  wrap.innerHTML = '';
  const colors = ['#7c5cfc','#f59e0b','#34d399','#f87171','#60a5fa','#fb923c','#f472b6','#facc15'];
  for (let i = 0; i < 100; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.cssText = `
      left: ${Math.random()*100}%;
      background: ${colors[i % colors.length]};
      width: ${6 + Math.random()*8}px;
      height: ${6 + Math.random()*8}px;
      border-radius: ${Math.random() > 0.5 ? '50%' : '2px'};
      --fall-dur: ${2 + Math.random()*3}s;
      --fall-delay: ${Math.random()*2}s;
    `;
    wrap.appendChild(el);
  }
}

function playAgain() {
  state.currentQuestionIndex = -1;
  state.wheelSpinning = false;
  wheelAngle = 0;
  if (state.role === 'host') {
    roomRef().update({ spinResult: null, gameEvent: null, currentQuestion: -1 });
    showScreen('screen-game');
    document.getElementById('question-display').classList.add('hidden');
    document.getElementById('wheel-wrap').style.display = 'flex';
    document.getElementById('btn-show-prize').classList.add('hidden');
    // Redraw wheel
    ref(`rooms/${state.roomCode}/players`).get().then(snap => {
      drawInitialWheel(Object.values(snap.val() || {}));
    });
  } else {
    showScreen('screen-player');
  }
}

/* ================================================================
   PLAYER LISTENER
================================================================ */
function listenAsPlayer() {
  roomRef().on('value', snap => {
    const room = snap.val();
    if (!room) return;

    // Update entries display
    const myData = room.players && room.players[state.playerId];
    if (myData) {
      document.getElementById('player-entries').textContent = myData.entries || 1;
    }

    const event = room.gameEvent;
    if (!event) return;

    if (event.type === 'question') {
      const q = room.questions[event.questionIndex];
      state.currentQuestionIndex = event.questionIndex;
      showPlayerQuestion(q, room);
    } else if (event.type === 'reveal') {
      const q = room.questions[event.questionIndex];
      revealPlayerAnswer(q, room);
    } else if (event.type === 'spinResult') {
      showPlayerSpinResult(event.winner);
    } else if (event.type === 'prize') {
      const prize = room.prize || {};
      showPrizeScreen(prize.title, prize.desc, prize.img, event.winner || room.spinResult);
    }
  });
}

function showPlayerQuestion(q, room) {
  const main = document.getElementById('player-main');
  const letters = 'ABCD';

  let optionsHTML = '';
  if (q.type === 'truefalse') {
    optionsHTML = `<div class="tf-options">
      <div class="tf-btn true-btn player-q-option" data-ans="0">✓ True</div>
      <div class="tf-btn false-btn player-q-option" data-ans="1">✗ False</div>
    </div>`;
  } else if (q.type === 'poll') {
    optionsHTML = `<div class="poll-option-wrap">${q.options.map((o,i) => `
      <div class="poll-option player-q-option" data-ans="${i}">
        <span>${o}</span>
      </div>`).join('')}</div>`;
  } else {
    optionsHTML = `<div class="player-q-options">${q.options.map((o,i) => `
      <div class="player-q-option" data-ans="${i}">
        <span class="opt-letter">${letters[i]}</span> ${o}
      </div>`).join('')}</div>`;
  }

  main.innerHTML = `
    <div class="player-question-card">
      <div class="q-progress">Q${state.currentQuestionIndex+1}</div>
      <div class="q-text-display">${q.text}</div>
      ${optionsHTML}
      <div id="player-answer-status"></div>
    </div>`;

  main.querySelectorAll('.player-q-option').forEach(el => {
    el.addEventListener('click', async () => {
      if (el.classList.contains('selected') || el.classList.contains('voted')) return;
      const ans = parseInt(el.dataset.ans);
      main.querySelectorAll('.player-q-option').forEach(x => x.classList.add('answered'));
      el.classList.add('selected');

      await ref(`rooms/${state.roomCode}/players/${state.playerId}/answer`).set(ans);

      const statusEl = document.getElementById('player-answer-status');
      if (q.type === 'poll') {
        statusEl.innerHTML = `<div class="answer-status poll">📊 Vote recorded!</div>`;
      } else {
        const isCorrect = ans === q.correctIndex;
        statusEl.innerHTML = `<div class="answer-status ${isCorrect ? 'correct' : 'wrong'}">
          ${isCorrect ? `🎉 Correct! +${q.weight} entries` : '❌ Wrong answer'}
        </div>`;
      }
    });
  });
}

function revealPlayerAnswer(q, room) {
  const opts = document.querySelectorAll('.player-q-option');
  opts.forEach((el, i) => {
    el.classList.add('answered');
    if (q.type !== 'poll') {
      if (i === q.correctIndex) el.classList.add('correct');
      else if (el.classList.contains('selected')) el.classList.add('wrong');
    }
  });
}

function showPlayerSpinResult(winner) {
  const main = document.getElementById('player-main');
  const isWinner = winner === state.playerName;
  main.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;flex:1;gap:24px;padding:48px 0;text-align:center;">
      <div style="font-size:72px;animation:spinAnim 0.5s ease">${isWinner ? '🎉' : '🎡'}</div>
      <div style="font-family:var(--font-head);font-size:28px;font-weight:800;color:${isWinner?'var(--gold)':'var(--text)'}">${isWinner ? "You won!" : `${winner} won!`}</div>
      <div style="color:var(--text2);font-size:15px;">${isWinner ? "Congratulations! 🥳" : "Better luck next time!"}</div>
    </div>`;
}

/* ================================================================
   SCREEN TRANSITIONS
================================================================ */
function showScreen(id) {
  const current = document.querySelector('.screen.active');
  if (current) {
    current.classList.add('exit');
    setTimeout(() => { current.classList.remove('active', 'exit'); }, 400);
  }
  const next = document.getElementById(id);
  if (!next) return;
  setTimeout(() => { next.classList.add('active'); }, 50);

  // Special: draw initial wheel when game screen shown
  if (id === 'screen-game') {
    setTimeout(() => {
      ref(`rooms/${state.roomCode}/players`).get().then(snap => {
        const players = Object.values(snap.val() || {});
        if (!players.length) {
          drawWheel(document.getElementById('wheelCanvas').getContext('2d'), ['Add players!'], 0, CANVAS_SIZE, CANVAS_SIZE/2, CANVAS_SIZE/2, CANVAS_SIZE/2-4);
        } else {
          drawInitialWheel(players);
        }
      });
    }, 100);
  }
}

/* ================================================================
   UTILITIES
================================================================ */
function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({length:5}, () => chars[Math.floor(Math.random()*chars.length)]).join('');
}

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'spin-result-toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}
