/* =========================================
   KOOL RIFFS - THE GOLD WALL, AS DATA (Rob's levers)
   =========================================
   The five songs on the studio wall, which levels are tracks on which song,
   and every number that decides points, time, gold, platinum and diamond.
   wall.js reads this file and nothing else decides it. Change freely.

   THE RULING (Rob, 2026-11-02, ideas/gold-records.md):
     - The wall holds the five SONGS. Every level passed is a TRACK on one song.
     - A track to do is an empty album sleeve; a track done is black vinyl.
     - A song with every track done goes GOLD, and gold lives only on the wall.
   THE TEST BUILD ADDS (channel topic, 2026-12-22): "Use gold albums to pass
   levels and platinum and diamond as a point scoring system. Each exercise
   needs to be worth points and time." So:
     - GOLD     = every track on the song done. That song (that level) is passed.
     - PLATINUM = the song's points reach  tracks x platinumPerTrack.
     - DIAMOND  = the song's points reach  tracks x diamondPerTrack.
     Platinum and diamond are the same record on the wall, re-certified, as in
     the real record industry. Nothing but the wall is ever gold.

   POINTS FOR ONE TRACK (all whole numbers on screen):
       clearPoints                       once the track is done
     + best score in its game x scoreScale[game]   (only correct answers score)
     + timeBonus x seconds under par     on the fastest clear (never below 0)
   `par` is each track's time in seconds: clear it faster and the spare
   seconds become points. A track with no par uses parDefault[game].

   TRACK KINDS (game):
     staff | note | real   Staff, Note, Real Smash; stage = that game's stage id
     lab                   Rhythm Stomp Lab; stage = level id (RSTOMP_LEVELS)
     warm                  Beat Smash's Warm-up with Tango on this song's tune
     run                   play the song itself: its level run in Beat Smash
   ========================================= */
const KR_TEST_BUILD = true;   // the tester build: skips gates that block a tester (see wall.js)

KR.wallData = {
    clearPoints: 100,
    timeBonus: 1,                 // points for each second under par
    platinumPerTrack: 150,        // a song averaging this a track is platinum
    diamondPerTrack: 200,         // ...and this, diamond
    scoreScale: { staff: 1, note: 1, real: 1, lab: 1.5, warm: 0, run: 10 },
    parDefault: { staff: 120, note: 120, real: 90, lab: 180, warm: 60, run: 300 },
    hookSeconds: 6,               // tap a record: this much of the song plays

    // In LEVEL order (Rob: "each song is a level"; Stomp Lab albums 1 to 5).
    // `song` is the recording's id in content/stomp-songs.js (none yet for
    // Jam City and Kool Riffs). `album` is the Stomp Lab album it carries.
    songs: [
        { id: 'stomp-the-beat', level: 1, song: 'stomp-the-beat', album: 'beat', tracks: [
            { game: 'warm', stage: 'stomp-the-beat' },
            { game: 'lab',   stage: '0' },
            { game: 'lab',   stage: '4' },
            { game: 'staff', stage: 'lines' },
            { game: 'staff', stage: 'spaces' },
            { game: 'staff', stage: 'mixed' },
            { game: 'staff', stage: 'numbers' },
            { game: 'staff', stage: 'ledger', par: 60 },
        ] },
        // The Long Hold: its rhythm is Level 2, The Held Beat; its pitch
        // tracks start at Note Smash (Rob, 2026-11-02).
        { id: 'the-long-hold', level: 2, song: 'the-long-hold', album: 'ties', tracks: [
            { game: 'warm', stage: 'the-long-hold' },
            { game: 'lab',   stage: '2' },
            { game: 'lab',   stage: '1' },
            { game: 'lab',   stage: '3' },
            { game: 'lab',   stage: '5' },
            { game: 'lab',   stage: '6' },
            { game: 'lab',   stage: '7' },
            { game: 'lab',   stage: '8' },
            { game: 'lab',   stage: '9' },
            { game: 'note',  stage: 'lines' },
            { game: 'note',  stage: 'spaces' },
            { game: 'note',  stage: 'mixed' },
            { game: 'note',  stage: 'ledger' },
            { game: 'run',   stage: 'the-long-hold' },
        ] },
        { id: 'stomp-the-beat-soul', level: 3, song: 'stomp-the-beat-soul', album: 'quavers', tracks: [
            { game: 'warm', stage: 'stomp-the-beat-soul' },
            { game: 'lab',   stage: '10' },
            { game: 'lab',   stage: '11' },
            { game: 'lab',   stage: '12' },
            { game: 'lab',   stage: '13' },
            { game: 'real',  stage: 'lines' },
            { game: 'real',  stage: 'spaces' },
            { game: 'real',  stage: 'mixed' },
            { game: 'run',   stage: 'stomp-the-beat-soul' },
        ] },
        { id: 'jam-city', level: 4, song: null, album: 'pump', tracks: [
            { game: 'lab',   stage: '14' },
            { game: 'lab',   stage: '15' },
            { game: 'lab',   stage: '16' },
            { game: 'real',  stage: 'ledger' },
        ] },
        { id: 'kool-riffs', level: 5, song: null, album: 'review', tracks: [
            { game: 'lab',   stage: '17' },
            { game: 'lab',   stage: '18' },
            { game: 'lab',   stage: '19' },
            { game: 'real',  stage: 'real-smash', par: 60 },
        ] },
    ],
};
