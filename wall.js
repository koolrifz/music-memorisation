/* =========================================
   KOOL RIFFS - THE GOLD WALL (the tester build's spine)
   =========================================
   The five songs on the studio wall (content/wall.js). Every level passed in
   any game is a TRACK on one song; a song with every track done goes GOLD;
   its points take it on to PLATINUM and DIAMOND. The numbers are all in
   content/wall.js, so Rob tunes them there, never here.

   Progress is READ through each game's own getter (never a copy of its
   storage), so the teacher's Open code and every game's unlock chain apply.
   The only things this file keeps itself:
     koolRiffsWallTimes   { 'staff:lines': fastest clear in seconds, ... }
     koolRiffsWallMetals  { songId: 'gold' | 'platinum' | 'diamond' }  (what has been celebrated)

   WORDS DO NOT GO IN THE CODE: every word is a lang/ id ('wall.*').
   ========================================= */

const KR_WALL_TIMES_KEY = 'koolRiffsWallTimes';
const KR_WALL_METALS_KEY = 'koolRiffsWallMetals';
const KR_WALL_METAL_ORDER = ['none', 'gold', 'platinum', 'diamond'];

KR.fromWall = false;      // true while a game opened from the wall: "back" returns to the wall
let krWallSelected = null;
let krWallHook = null;    // the Audio playing a song's hook

function krWallJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (e) { return {}; }
}
function krWallSave(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* no storage: not kept */ }
}

/* ---------- Reading one track from its game ----------
   Every reader returns { open, cleared, score } and never throws. */
const KR_WALL_READERS = {
    staff: stage => krWallStage(getG1PathwayProgress(), stage),
    note:  stage => krWallStage(getG2PathwayProgress(), stage),
    real:  stage => krWallStage(getG3PathwayProgress(), stage),
    lab:   stage => krWallStage(getRstompProgress(), stage),
    warm:  song => {
        const w = ssongProgressOf(song).warm || {};
        return { open: ssongWarmOpen(song), cleared: !!w.passed, score: 0 };
    },
    run:   song => {
        const r = ssongProgressOf(song).run || {};
        return { open: ssongLevelOpen(song), cleared: !!r.topped, score: r.best || 0 };
    },
};

function krWallStage(progress, stage) {
    const rec = (progress.stageProgress || {})[stage] || {};
    return { open: (progress.unlockedStages || []).includes(stage), cleared: !!rec.cleared, score: rec.bestScore || 0 };
}

function krWallKey(track) { return track.game + ':' + track.stage; }

function krWallTrack(track) {
    const d = KR.wallData;
    let st = { open: false, cleared: false, score: 0 };
    try { st = KR_WALL_READERS[track.game](track.stage); } catch (e) { /* the game can't be read: nothing done */ }
    const par = track.par || d.parDefault[track.game] || 120;
    const best = krWallJSON(KR_WALL_TIMES_KEY)[krWallKey(track)];
    const scorePts = Math.round((st.score || 0) * (d.scoreScale[track.game] || 0));
    const timePts = st.cleared && best ? Math.max(0, Math.round((par - best) * d.timeBonus)) : 0;
    const points = st.cleared ? d.clearPoints + scorePts + timePts : scorePts;
    return { track, open: st.open || st.cleared, cleared: st.cleared, scorePts, timePts, points, par, best: best || null };
}

// A song: its tracks, points, metal, and how far to the next one.
function krWallSong(song) {
    const d = KR.wallData;
    const tracks = song.tracks.map(krWallTrack);
    const n = tracks.length;
    const done = tracks.filter(t => t.cleared).length;
    const points = tracks.reduce((sum, t) => sum + t.points, 0);
    const lines = { platinum: n * d.platinumPerTrack, diamond: n * d.diamondPerTrack };
    let metal = 'none';
    if (done === n) metal = points >= lines.diamond ? 'diamond' : points >= lines.platinum ? 'platinum' : 'gold';
    const next = metal === 'none' ? 'gold' : metal === 'gold' ? 'platinum' : metal === 'platinum' ? 'diamond' : null;
    return { song, tracks, total: n, done, points, lines, metal, next, toNext: next && next !== 'gold' ? Math.max(0, lines[next] - points) : 0 };
}

function krWallAll() { return KR.wallData.songs.map(krWallSong); }

/* ---------- Words for a track ---------- */
function krWallTrackName(track) {
    const g = track.game, s = track.stage;
    if (g === 'staff') return KR.t('wall.game.staff', { name: KR.t('g1.stage.' + s) });
    if (g === 'note')  return KR.t('wall.game.note',  { name: KR.t('g2.stage.' + s) });
    if (g === 'real')  return KR.t('wall.game.real',  { name: KR.t('g3.stage.' + s) });
    if (g === 'lab')   return KR.t('wall.game.lab',   { n: rstompLevelNumber(s), name: rstompLevelName(s) });
    if (g === 'warm')  return KR.t('wall.game.warm');
    if (g === 'run')   return KR.t('wall.game.run');
    return '';
}

function krWallClock(sec) {
    sec = Math.round(sec);
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

/* ---------- Opening a track ---------- */
function krWallPlay(track) {
    krWallStopHook();
    KR.fromWall = true;
    KR.fromStudio = true;
    const g = track.game, s = track.stage;
    if (g === 'staff') { launchGame('view-game1'); selectG1Stage(s); }
    else if (g === 'note') { launchGame('view-game2'); selectG2Stage(s); }
    else if (g === 'real') { launchGame('view-game3'); selectG3Stage(s); }
    else if (g === 'lab') { launchGame('view-rhythm-lab'); selectRstompLevel(s); }
    else if (g === 'warm') { launchGame('view-beat'); if (typeof bsmashAudio === 'function') bsmashAudio(); ssongOpenWarm(s); }
    else if (g === 'run') { launchGame('view-beat'); if (typeof bsmashAudio === 'function') bsmashAudio(); ssongStartLevel(s); }
}

/* ---------- The hook: a few seconds of the song (Rob: "tap a record on the
   wall: a short hook plays") ---------- */
function krWallHookStart(song) {
    const rec = song.song && KR.stompSongs && KR.stompSongs[song.song];
    const beats = song.song && KR.stompBeats && KR.stompBeats[song.song];
    const src = rec && KR.audio && KR.audio[rec.audio];
    if (!src || !beats) return null;
    const chorus = (rec.sections || []).find(x => x.id === 'chorus');
    const at = chorus ? beats[chorus.first * 4] : 0;
    return { src, at: at || 0 };
}

function krWallStopHook() {
    if (krWallHook) { try { krWallHook.pause(); } catch (e) { /* gone */ } }
    krWallHook = null;
    document.querySelectorAll('.wall-hook.playing').forEach(b => b.classList.remove('playing'));
}

function krWallPlayHook(song, button) {
    const hook = krWallHookStart(song);
    if (!hook) return;
    if (krWallHook) { krWallStopHook(); return; }
    const audio = new Audio(hook.src);
    krWallHook = audio;
    button.classList.add('playing');
    // Jump to the chorus once the file can be sought (a server without byte
    // ranges can't seek: then the hook is the song's opening, which is fine).
    let sought = false;
    const seek = () => { if (sought) return; try { audio.currentTime = hook.at; sought = audio.currentTime > 0; } catch (e) { /* plays from the top */ } };
    audio.addEventListener('loadedmetadata', seek);
    audio.addEventListener('canplay', seek);
    audio.play().catch(() => krWallStopHook());
    setTimeout(() => { if (krWallHook === audio) krWallStopHook(); }, (KR.wallData.hookSeconds + 0.8) * 1000);
}

/* ---------- Drawing the wall ---------- */
function krWallMake(tag, cls, parent, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
}

function krWallDisc(metal, parent, frac) {
    const disc = krWallMake('span', 'wall-disc metal-' + metal, parent);
    krWallMake('span', 'wall-disc-label', disc);
    if (metal === 'none') disc.style.setProperty('--fill', Math.round((frac || 0) * 100) + '%');
    return disc;
}

function renderWall() {
    const songs = krWallAll();
    if (!krWallSelected || !songs.some(s => s.song.id === krWallSelected)) {
        const firstOpen = songs.find(s => s.metal === 'none') || songs[songs.length - 1];
        krWallSelected = firstOpen.song.id;
    }

    // The five records along the wall.
    const strip = document.getElementById('wall-records');
    strip.innerHTML = '';
    songs.forEach(s => {
        const b = krWallMake('button', 'wall-record' + (s.song.id === krWallSelected ? ' selected' : ''), strip);
        b.type = 'button';
        b.dataset.song = s.song.id;
        krWallDisc(s.metal, b, s.done / s.total);
        krWallMake('span', 'wall-record-level', b, KR.t('wall.level', { n: s.song.level }));
        krWallMake('span', 'wall-record-name', b, KR.t('wall.song.' + s.song.id));
        b.onclick = () => { krWallStopHook(); krWallSelected = s.song.id; renderWall(); };
    });

    // The open record: its numbers and its tracks.
    const s = songs.find(x => x.song.id === krWallSelected);
    const box = document.getElementById('wall-song');
    box.innerHTML = '';
    const head = krWallMake('div', 'wall-song-head', box);
    krWallDisc(s.metal, head, s.done / s.total).classList.add('big');
    const titles = krWallMake('div', 'wall-song-titles', head);
    krWallMake('h2', null, titles, KR.t('wall.song.' + s.song.id));
    krWallMake('p', 'wall-song-sub', titles, KR.t('wall.song.sub', { n: s.song.level, album: KR.t('stomp.album.' + s.song.album) }));
    krWallMake('p', 'wall-metal metal-' + s.metal, titles, KR.t('wall.metal.' + s.metal));
    if (krWallHookStart(s.song)) {
        const hook = krWallMake('button', 'wall-hook', head, KR.t('wall.hook'));
        hook.type = 'button';
        hook.setAttribute('aria-label', KR.t('wall.hook.label'));
        hook.onclick = () => krWallPlayHook(s.song, hook);
    }

    // Points, and how far to the next record.
    const nums = krWallMake('div', 'wall-nums', box);
    const pts = krWallMake('div', 'wall-num', nums);
    krWallMake('b', null, pts, String(s.points));
    krWallMake('span', null, pts, KR.t('wall.points'));
    const tr = krWallMake('div', 'wall-num', nums);
    krWallMake('b', null, tr, KR.t('wall.tracks.count', { done: s.done, total: s.total }));
    krWallMake('span', null, tr, KR.t('wall.tracks'));
    const goal = krWallMake('p', 'wall-goal', box);
    if (s.next === 'gold') goal.textContent = KR.t('wall.goal.gold', { n: s.total - s.done });
    else if (s.next) goal.textContent = KR.t('wall.goal.' + s.next, { n: s.toNext });
    else goal.textContent = KR.t('wall.goal.done');
    const bar = krWallMake('div', 'wall-bar', box);
    const lineMax = s.lines.diamond;
    const fill = krWallMake('span', 'wall-bar-fill', bar);
    fill.style.width = Math.min(100, s.points / lineMax * 100) + '%';
    [['platinum', s.lines.platinum], ['diamond', s.lines.diamond]].forEach(([m, v]) => {
        const tick = krWallMake('span', 'wall-bar-tick tick-' + m, bar);
        tick.style.left = Math.min(100, v / lineMax * 100) + '%';
        tick.title = KR.t('wall.metal.' + m);
    });

    const list = krWallMake('ol', 'wall-tracks', box);
    s.tracks.forEach((t, i) => {
        const li = krWallMake('li', null, list);
        const row = krWallMake('button', 'wall-track' + (t.cleared ? ' done' : '') + (t.open ? '' : ' locked'), li);
        row.type = 'button';
        row.dataset.key = krWallKey(t.track);
        row.disabled = !t.open;
        krWallMake('span', t.cleared ? 'wall-vinyl' : 'wall-sleeve', row).setAttribute('aria-hidden', 'true');
        const words = krWallMake('span', 'wall-track-words', row);
        krWallMake('span', 'wall-track-name', words, KR.t('wall.track.n', { n: i + 1, name: krWallTrackName(t.track) }));
        let detail;
        if (!t.open) detail = KR.t('wall.track.locked');
        else if (t.cleared) detail = KR.t(t.best ? 'wall.track.done.time' : 'wall.track.done', { pts: t.points, time: t.best ? krWallClock(t.best) : '', par: krWallClock(t.par) });
        else detail = KR.t('wall.track.todo', { pts: KR.wallData.clearPoints, par: krWallClock(t.par) });
        krWallMake('span', 'wall-track-detail', words, detail);
        if (t.open) {
            krWallMake('span', 'wall-track-go', row, KR.t(t.cleared ? 'wall.track.again' : 'wall.track.play'));
            row.onclick = () => krWallPlay(t.track);
        }
    });
    krWallMake('p', 'wall-rules', box, KR.t('wall.rules', { gold: s.total, plat: KR.wallData.platinumPerTrack, dia: KR.wallData.diamondPerTrack, par: KR.wallData.timeBonus }));
}

/* ---------- Celebrating a new record (once each) ---------- */
function krWallCelebrate(then) {
    const seen = krWallJSON(KR_WALL_METALS_KEY);
    const ups = krWallAll().filter(s => KR_WALL_METAL_ORDER.indexOf(s.metal) > KR_WALL_METAL_ORDER.indexOf(seen[s.song.id] || 'none'));
    if (!ups.length) { if (then) then(); return false; }
    const s = ups[0];
    seen[s.song.id] = s.metal;
    krWallSave(KR_WALL_METALS_KEY, seen);
    krWallSelected = s.song.id;
    KR.celebrate({
        title: KR.t('wall.celebrate.' + s.metal + '.title'),
        line: KR.t('wall.celebrate.' + s.metal + '.line', { song: KR.t('wall.song.' + s.song.id) }),
        stars: KR_WALL_METAL_ORDER.indexOf(s.metal),
        then: () => krWallCelebrate(then),
    });
    return true;
}

/* ---------- Coming in and going out ---------- */
function enterWall(songId) {
    if (songId) krWallSelected = songId;
    launchGame('view-wall');
}

function leaveWall() {
    krWallStopHook();
    KR.fromWall = false;
    KR.fromStudio = true;
    launchGame('view-studio');
}

function krWallShow() {
    renderWall();
    const guide = document.getElementById('wall-guide');
    const seen = krWallJSON(KR_WALL_METALS_KEY);
    const any = Object.keys(seen).length > 0;
    KR.say(any ? 'wall.say.back' : 'wall.say.hello', { box: guide, speaker: 'riff', pose: 'studio.head.riff', silent: true });
    krWallCelebrate(() => renderWall());
}

// Wraps launchGame (script.js, then studio.js's wrap): a game opened from the
// wall comes back to the wall when it asks for the dashboard or the studio.
(function () {
    const original = launchGame;
    launchGame = function (targetViewId) {
        if (KR.fromWall && (targetViewId === 'view-dashboard' || targetViewId === 'view-studio')) targetViewId = 'view-wall';
        original(targetViewId);
        if (targetViewId === 'view-wall') krWallShow();
        else krWallStopHook();
    };
})();

/* ---------- Time: every track is worth time as well as points ----------
   The clock starts when a stage starts and stops when the game records a
   result. A clear's time is kept if it is the fastest. The clock restarts at
   every result, so a course that flows from one stage straight into the next
   (Staff Smash) times each stage on its own. Pause time counts: it is a sprint. */
const krWallClockStart = {};
function krWallTimeStart(game) { krWallClockStart[game] = performance.now(); }
function krWallTimeStop(game, stage, cleared) {
    const t0 = krWallClockStart[game];
    krWallClockStart[game] = performance.now();
    if (!cleared || t0 == null) return;
    const sec = (performance.now() - t0) / 1000;
    if (sec < 2) return;   // not a real clear (a teacher jump, a replayed screen)
    const times = krWallJSON(KR_WALL_TIMES_KEY);
    const key = game + ':' + stage;
    if (!times[key] || sec < times[key]) { times[key] = Math.round(sec * 10) / 10; krWallSave(KR_WALL_TIMES_KEY, times); }
}

function krWallWrap(name, fn) {
    if (typeof window[name] !== 'function') return;
    const original = window[name];
    window[name] = function () { try { fn.apply(this, arguments); } catch (e) { /* timing must never break a game */ } return original.apply(this, arguments); };
}
function krWallWrapAfter(name, fn) {
    if (typeof window[name] !== 'function') return;
    const original = window[name];
    window[name] = function () {
        const before = (() => { try { return fn.before ? fn.before.apply(this, arguments) : null; } catch (e) { return null; } })();
        const out = original.apply(this, arguments);
        try { fn.after.call(this, before, arguments); } catch (e) { /* timing must never break a game */ }
        return out;
    };
}

(function () {
    krWallWrap('startSelectedG1Stage', () => krWallTimeStart('staff'));
    krWallWrap('startSelectedG2Stage', () => krWallTimeStart('note'));
    krWallWrap('startSelectedG3Stage', () => krWallTimeStart('real'));
    krWallWrap('startRstompLevel', () => krWallTimeStart('lab'));
    // A result: which stage, and did it clear? Read the game's own record after it saves.
    const cleared = (progress, stage) => !!(((progress().stageProgress || {})[stage] || {}).cleared);
    krWallWrapAfter('recordG1PathwayResult', { after: (b, a) => krWallTimeStop('staff', g1SelectedStage, a[0] && cleared(getG1PathwayProgress, g1SelectedStage)) });
    krWallWrapAfter('recordG2StageResult', { after: (b, a) => krWallTimeStop('note', a[0], a[1] && cleared(getG2PathwayProgress, a[0])) });
    krWallWrapAfter('recordG3StageResult', { after: (b, a) => krWallTimeStop('real', g3SelectedStage, a[0] && cleared(getG3PathwayProgress, g3SelectedStage)) });
    krWallWrapAfter('recordRstompResult', { after: (b, a) => krWallTimeStop('lab', rstompSelectedLevel, a[0] && cleared(getRstompProgress, rstompSelectedLevel)) });

    // THE TESTER BUILD: the wall opens Stomp Lab's tracks directly, so the
    // Artistic License gate (Value Smash first) is skipped. Rob's call whether
    // it comes back once Value Smash is mapped and on the wall.
    if (typeof KR_TEST_BUILD !== 'undefined' && KR_TEST_BUILD && typeof vsmashGateStompLab === 'function') {
        window.vsmashGateStompLab = function () { return false; };
    }
})();
