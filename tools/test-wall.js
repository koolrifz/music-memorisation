#!/usr/bin/env node
// Tests for wall.js (the gold wall's points, time and records), with every
// game's getter stubbed, so no browser is needed.
// Run: node tools/test-wall.js
const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const path = require('path');
let n = 0;
function t(name, fn) { try { fn(); n++; console.log('PASS  ' + name); } catch (e) { console.log('FAIL  ' + name + '\n   ' + e.message); process.exitCode = 1; } }

// A fresh world: storage, the games' saves, and stubs for what wall.js calls.
function world(saves) {
    const mem = Object.assign({}, saves.storage || {});
    const ctx = {
        console, performance: { now: () => 0 },
        localStorage: { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } },
        KR: { t: id => id },
        launchGame: () => {},
        getG1PathwayProgress: () => saves.staff || { unlockedStages: ['lines'], stageProgress: {} },
        getG2PathwayProgress: () => saves.note || { unlockedStages: ['lines'], stageProgress: {} },
        getG3PathwayProgress: () => saves.real || { unlockedStages: ['lines'], stageProgress: {} },
        getRstompProgress: () => saves.lab || { unlockedStages: ['0'], stageProgress: {} },
        ssongProgressOf: id => (saves.songs || {})[id] || {},
        ssongWarmOpen: () => true, ssongLevelOpen: () => false,
    };
    ctx.window = ctx;
    vm.createContext(ctx);
    ['content/wall.js', 'wall.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f }));
    return { ctx, mem };
}
const song1 = c => c.krWallSong(c.KR.wallData.songs[0]);
const allStaff = score => ({ unlockedStages: ['lines', 'spaces', 'mixed', 'numbers', 'ledger'],
    stageProgress: Object.fromEntries(['lines', 'spaces', 'mixed', 'numbers', 'ledger'].map(id => [id, { cleared: true, bestScore: score }])) });
const allLab = score => ({ unlockedStages: ['0', '4'], stageProgress: { 0: { cleared: true, bestScore: score }, 4: { cleared: true, bestScore: score } } });

t('a fresh device: nothing gold, no points, the first tracks open', () => {
    const s = song1(world({}).ctx);
    assert.strictEqual(s.metal, 'none'); assert.strictEqual(s.points, 0); assert.strictEqual(s.done, 0);
    assert.strictEqual(s.next, 'gold');
    assert.ok(s.tracks.find(x => x.track.game === 'staff' && x.track.stage === 'lines').open);
    assert.ok(!s.tracks.find(x => x.track.game === 'staff' && x.track.stage === 'spaces').open);
});

t('a score with no clear is points but not a track', () => {
    const s = song1(world({ staff: { unlockedStages: ['lines'], stageProgress: { lines: { cleared: false, bestScore: 12 } } } }).ctx);
    const tr = s.tracks.find(x => x.track.stage === 'lines');
    assert.strictEqual(tr.cleared, false); assert.strictEqual(tr.points, 12);
});

t('every track done is gold, and only then', () => {
    const half = song1(world({ staff: allStaff(0) }).ctx);
    assert.strictEqual(half.metal, 'none');
    const full = song1(world({ staff: allStaff(0), lab: allLab(0), songs: { 'stomp-the-beat': { warm: { passed: true } } } }).ctx);
    assert.strictEqual(full.done, full.total); assert.strictEqual(full.metal, 'gold');
    assert.strictEqual(full.points, full.total * 100);
});

t('points take a gold record to platinum, then diamond', () => {
    const base = { lab: allLab(0), songs: { 'stomp-the-beat': { warm: { passed: true } } } };
    const plat = song1(world(Object.assign({ staff: allStaff(80) }, base)).ctx);   // 8 tracks: 800 + 5 x 80 = 1200
    assert.strictEqual(plat.points, 1200); assert.strictEqual(plat.metal, 'platinum');
    const dia = song1(world(Object.assign({ staff: allStaff(160) }, base)).ctx);   // 800 + 800 = 1600
    assert.strictEqual(dia.metal, 'diamond'); assert.strictEqual(dia.next, null);
});

t('time under par is points; over par costs nothing', () => {
    const times = JSON.stringify({ 'staff:lines': 70, 'staff:spaces': 500 });
    const s = song1(world({ staff: allStaff(0), storage: { koolRiffsWallTimes: times } }).ctx);
    assert.strictEqual(s.tracks.find(x => x.track.stage === 'lines').timePts, 50);   // par 120
    assert.strictEqual(s.tracks.find(x => x.track.stage === 'spaces').timePts, 0);
});

t('the fastest clear is kept; a slower one, a miss or a two-second blip is not', () => {
    const { ctx, mem } = world({});
    let now = 0; ctx.performance.now = () => now;
    ctx.krWallTimeStart('staff'); now = 80000; ctx.krWallTimeStop('staff', 'lines', true);
    ctx.krWallTimeStart('staff'); now += 95000; ctx.krWallTimeStop('staff', 'lines', true);
    ctx.krWallTimeStart('staff'); now += 30000; ctx.krWallTimeStop('staff', 'lines', false);
    ctx.krWallTimeStart('staff'); now += 1000; ctx.krWallTimeStop('staff', 'lines', true);
    assert.strictEqual(JSON.parse(mem.koolRiffsWallTimes)['staff:lines'], 80);
});

t('every level on the wall is on one song only', () => {
    const c = world({}).ctx;
    const keys = c.KR.wallData.songs.flatMap(s => s.tracks.map(c.krWallKey));
    assert.strictEqual(new Set(keys).size, keys.length);
});

console.log('\n' + n + ' passed');
