/* =========================================
   KOOL RIFFS - STORAGE THAT NEVER BREAKS THE GAME
   =========================================
   Every game keeps its progress in localStorage. Some places a tester may
   open the app (a page shown inside another site's frame, a private window
   on some phones) refuse localStorage and throw when it is touched. Then
   this puts an in-memory stand-in in its place, so everything still plays;
   progress just lasts until the page is closed. Where localStorage works,
   this does nothing at all.
   ========================================= */
(function () {
    try {
        const k = '__koolRiffsProbe';
        window.localStorage.setItem(k, '1');
        window.localStorage.removeItem(k);
        return;
    } catch (e) { /* no storage here: use the stand-in below */ }
    // The saved items are the object's own keys, as on the real thing, so
    // Object.keys(localStorage) still lists them (the teacher's Reset does).
    const store = {};
    const own = k => Object.prototype.hasOwnProperty.call(store, k);
    Object.defineProperties(store, {
        getItem:    { value: k => (own(String(k)) ? store[String(k)] : null) },
        setItem:    { value: (k, v) => { store[String(k)] = String(v); } },
        removeItem: { value: k => { delete store[String(k)]; } },
        clear:      { value: () => { Object.keys(store).forEach(k => delete store[k]); } },
        key:        { value: i => Object.keys(store)[i] || null },
        length:     { get: () => Object.keys(store).length },
    });
    try { Object.defineProperty(window, 'localStorage', { value: store, configurable: true }); } catch (e) { /* nothing more to try */ }
})();
