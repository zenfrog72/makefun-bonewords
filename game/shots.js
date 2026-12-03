// BONEWORDS screenshot staging: ?shot=cover|howto|vaults|ledger plays
// deterministic runs through the game's own moves (startVault, fillSlot,
// raiseWord, sealCurrentSkeleton, advanceAfterBanner, finishVault) with
// the timer frozen, so every number on screen — word points, streak
// bonuses, time bonuses, grades, lifetime totals — is computed by the
// scoring formula exactly as in live play. No display value is seeded.
(function () {
  var BW = window.BW = window.BW || {};

  function resetProgress() {
    BW.state.progress = BW.freshProgress();
    BW.state.vault = null;
    BW.state.play = null;
    BW.state.screen = 'home';
  }

  function composeWord(word) {
    var skeleton = BW.currentSkeleton();
    BW.slotPositions(skeleton.pattern).forEach(function (pos) {
      BW.fillSlot(word[pos]);
    });
  }

  function raiseWord(word) {
    composeWord(word);
    BW.raiseWord();
  }

  function raiseWords(words) {
    words.forEach(function (word) { raiseWord(word); });
  }

  // Plays one skeleton: any invalid raises first (they break the streak
  // and cost 3s, as in live play), then the planned words. A cracked
  // skeleton has its remaining time set just before the final raise so
  // the time bonus derives from that clock; a sealed skeleton raises
  // its subset and then lets the timer run out. The banner is advanced
  // by hand because shot mode freezes the banner timer.
  function playSkeleton(plan) {
    (plan.invalid || []).forEach(function (word) { raiseWord(word); });
    if (plan.seal) {
      raiseWords(plan.words);
      BW.sealCurrentSkeleton();
    } else {
      var words = plan.words.slice();
      var last = words.pop();
      raiseWords(words);
      BW.state.play.timeLeft = plan.timeLeft;
      raiseWord(last);
    }
    BW.advanceAfterBanner();
  }

  function simulateVault(vaultIndex, plans) {
    BW.startVault(vaultIndex);
    plans.forEach(function (plan) { playSkeleton(plan); });
  }

  function wordsExcept(skeleton, sleeping) {
    return skeleton.words.filter(function (entry) {
      return sleeping.indexOf(entry.word) === -1;
    }).map(function (entry) { return entry.word; });
  }

  function buildPlans(vaultIndex, times, sleepingBySkeleton) {
    return BW.VAULTS[vaultIndex].skeletons.map(function (skeleton, i) {
      var sleeping = sleepingBySkeleton[i] || [];
      return {
        words: wordsExcept(skeleton, sleeping),
        timeLeft: times[i],
        seal: sleeping.length > 0
      };
    });
  }

  // Cover: a Vault II run mid-flight. C_T is cracked with 31s to spare,
  // then BAND and BIND are raised on B_ND and O is composed for BOND
  // without raising it; the clock freezes at 0:23 and the narration
  // prices BOND live from the streak.
  function stageCover() {
    resetProgress();
    BW.startVault(1);
    playSkeleton({ words: ['CAT', 'COT', 'CUT'], timeLeft: 31 });
    raiseWord('BAND');
    raiseWord('BIND');
    BW.state.play.timeLeft = 23;
    composeWord('BOND');
    BW.render(BW.state);
  }

  function stageHowTo() {
    resetProgress();
    BW.state.screen = 'howto';
    BW.render(BW.state);
  }

  // Home: three completed runs. Vault I raises all 27 words, Vault II
  // 26 of 28 with BOLL and BULL left sleeping as B_LL seals, Vault III
  // 23 of 27 with two skeletons sealing. Grades, bests and the lifetime
  // strip are whatever finishVault computed from those runs, leaving
  // the Deep Vault open and the last two vaults locked.
  function stageVaults() {
    resetProgress();
    simulateVault(0, buildPlans(0, [24, 18, 27, 14, 21, 16], {}));
    simulateVault(1, buildPlans(1, [20, 15, 26, 11, 0, 22, 17], { 4: ['BOLL', 'BULL'] }));
    simulateVault(2, buildPlans(2, [19, 25, 13, 0, 28, 0, 16], { 3: ['MOLL', 'MULL'], 5: ['PIN', 'PUN'] }));
    BW.state.screen = 'home';
    BW.render(BW.state);
  }

  // Debrief: a Vault III run raising every word except MULL, which is
  // left sleeping when M_LL seals. Two invalid raises (FOLL, PON) make
  // the accuracy derive, and each cracked skeleton finishes on a
  // different clock so the time bonus derives too.
  function stageLedger() {
    resetProgress();
    simulateVault(2, [
      { words: ['FALL', 'FELL', 'FILL', 'FULL'], invalid: ['FOLL'], timeLeft: 18 },
      { words: ['WALL', 'WELL', 'WILL'], timeLeft: 24 },
      { words: ['TALL', 'TELL', 'TILL', 'TOLL'], timeLeft: 12 },
      { words: ['MALL', 'MELL', 'MILL', 'MOLL'], seal: true },
      { words: ['RANG', 'RING', 'RUNG'], timeLeft: 27 },
      { words: ['PAN', 'PEN', 'PIN', 'PUN'], invalid: ['PON'], timeLeft: 9 },
      { words: ['GET', 'GIT', 'GOT', 'GUT'], timeLeft: 21 }
    ]);
    BW.render(BW.state);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (!shot) return;
    BW.state.shotMode = true;
    if (shot === 'cover') stageCover();
    else if (shot === 'howto') stageHowTo();
    else if (shot === 'vaults') stageVaults();
    else if (shot === 'ledger') stageLedger();
  });
})();
