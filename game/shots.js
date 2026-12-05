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
    BW.state.phase = null;
    BW.state.ledgerPhase = false;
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

  // Phase 1 · Raise: a Vault I run mid-flight. B_T is cracked on a 24s
  // clock, then PET is raised on P_T and PIT is composed without
  // raising it; the clock freezes at 0:31 and the narration prices PIT
  // from the live streak. The phase ribbon and scoring KPI band frame
  // the moment as the game's first phase.
  function stageRaise() {
    resetProgress();
    BW.startVault(0);
    playSkeleton({ words: ['BAT', 'BET', 'BIT', 'BOT', 'BUT'], timeLeft: 24 });
    raiseWord('PET');
    BW.state.play.timeLeft = 31;
    composeWord('PIT');
    BW.state.phase = { kind: 'raise', ribbon: 'PHASE 1 · RAISE EVERY WORD' };
    BW.render(BW.state);
  }

  // Phase 2 · Seal Risk: a Vault III run at the sealing instant. F_LL
  // (one invalid FOLL), W_LL and T_LL are cracked exactly as in the
  // ledger run, then MALL, MELL, MILL and MOLL are raised on M_LL and
  // the slot is left empty; the clock freezes at 0:07. The sleeping
  // word, its raise value and the letter a whisper would ghost are all
  // read back from the staged state, so the decision cards price the
  // real choice.
  function stageSealRisk() {
    resetProgress();
    BW.startVault(2);
    playSkeleton({ words: ['FALL', 'FELL', 'FILL', 'FULL'], invalid: ['FOLL'], timeLeft: 18 });
    playSkeleton({ words: ['WALL', 'WELL', 'WILL'], timeLeft: 24 });
    playSkeleton({ words: ['TALL', 'TELL', 'TILL', 'TOLL'], timeLeft: 12 });
    raiseWords(['MALL', 'MELL', 'MILL', 'MOLL']);
    BW.state.play.timeLeft = 7;
    var skeleton = BW.currentSkeleton();
    var raised = BW.state.play.raised.map(function (r) { return r.word; });
    var sleeping = skeleton.words.filter(function (entry) {
      return raised.indexOf(entry.word) === -1;
    });
    var last = sleeping[0];
    var slotPos = BW.slotPositions(skeleton.pattern)[0];
    BW.state.play.narration = last.word + ' — the last word still sleeping in ' +
      skeleton.pattern + '. Raise it before the bones seal.';
    BW.state.phase = {
      kind: 'seal',
      ribbon: 'PHASE 2 · SEAL RISK',
      sleepingWord: last.word,
      sleepingValue: BW.wordPoints(skeleton.pattern, last) + BW.streakBonus(BW.state.play.streak),
      ghostLetter: last.word[slotPos],
      whispersLeft: 2 - BW.state.play.whispersUsed
    };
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
    BW.state.ledgerPhase = true;
    BW.render(BW.state);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    if (!shot) return;
    BW.state.shotMode = true;
    if (shot === 'cover') stageCover();
    else if (shot === 'howto') stageRaise();
    else if (shot === 'vaults') stageSealRisk();
    else if (shot === 'ledger') stageLedger();
  });
})();
