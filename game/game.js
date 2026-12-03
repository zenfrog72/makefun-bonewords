// BONEWORDS game logic: the state machine that runs a vault from its
// first skeleton to the debrief ledger, plus input, timer, scoring,
// streaks, whispers and saved progress.
(function () {
  var BW = window.BW = window.BW || {};
  var STORAGE_KEY = 'bonewords-progress-v1';
  var NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];

  function defaultProgress() {
    return { unlocked: 1, grades: {}, best: {}, raisedWords: [], cracked: [], bestStreak: 0 };
  }

  function loadProgress() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultProgress();
      var parsed = JSON.parse(raw);
      var p = defaultProgress();
      if (typeof parsed.unlocked === 'number') p.unlocked = Math.max(1, Math.min(6, parsed.unlocked));
      if (parsed.grades) p.grades = parsed.grades;
      if (parsed.best) p.best = parsed.best;
      if (Array.isArray(parsed.raisedWords)) p.raisedWords = parsed.raisedWords;
      if (Array.isArray(parsed.cracked)) p.cracked = parsed.cracked;
      if (typeof parsed.bestStreak === 'number') p.bestStreak = parsed.bestStreak;
      return p;
    } catch (err) {
      return defaultProgress();
    }
  }

  function saveProgress() {
    if (BW.state.shotMode) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(BW.state.progress));
    } catch (err) {
      // Storage can be unavailable (private mode, file origins); the game
      // still plays, progress simply lasts for this visit only.
    }
  }

  BW.lifetimeOf = function (progress) {
    if (progress.lifetime) return progress.lifetime;
    var total = 0;
    Object.keys(progress.best).forEach(function (k) { total += progress.best[k] || 0; });
    return {
      words: progress.raisedWords.length,
      cracked: progress.cracked.length,
      bestStreak: progress.bestStreak,
      totalScore: total
    };
  };

  BW.state = {
    screen: 'home',
    shotMode: false,
    progress: defaultProgress(),
    vault: null,
    play: null
  };

  BW.freshProgress = function () {
    return defaultProgress();
  };

  // The streak bonus a raise earns right now: +10 per streak step,
  // capped at +50. One helper prices every raise and every narration.
  BW.streakBonus = function (streak) {
    return Math.min(50, 10 * streak);
  };

  // The single source for "how many words still sleep here": the sidebar
  // line and every narration sentence both read this count, so the two
  // can never disagree.
  BW.sleepingCount = function (state) {
    var s = state || BW.state;
    if (!s.vault || !s.play) return 0;
    var skeleton = BW.VAULTS[s.vault.index].skeletons[s.vault.skeletonIndex];
    return skeleton.words.length - s.play.raised.length;
  };

  BW.sleepingSentence = function (state) {
    var s = state || BW.state;
    var n = BW.sleepingCount(s);
    var skeleton = BW.VAULTS[s.vault.index].skeletons[s.vault.skeletonIndex];
    var word = NUMBER_WORDS[n] || String(n);
    word = word.charAt(0).toUpperCase() + word.slice(1);
    if (n === 1) return word + ' word still sleeps in ' + skeleton.pattern + '.';
    return word + ' words still sleep in ' + skeleton.pattern + '.';
  };

  BW.currentSkeleton = function () {
    return BW.VAULTS[BW.state.vault.index].skeletons[BW.state.vault.skeletonIndex];
  };

  function currentVault() {
    return BW.VAULTS[BW.state.vault.index];
  }

  function currentSkeleton() {
    return currentVault().skeletons[BW.state.vault.skeletonIndex];
  }

  function startNarration(skeleton) {
    var n = skeleton.words.length;
    return NUMBER_WORDS[n] + ' words sleep in ' + skeleton.pattern + ' — wake every one before it seals.';
  }

  BW.startVault = function (index) {
    BW.state.vault = {
      index: index,
      skeletonIndex: 0,
      score: 0,
      raises: 0,
      validRaises: 0,
      bestStreak: 0,
      timeBonus: 0,
      results: [],
      grade: null,
      newlyUnlocked: false
    };
    BW.state.screen = 'play';
    BW.setupSkeleton();
  };

  BW.setupSkeleton = function () {
    var skeleton = currentSkeleton();
    var slotCount = BW.slotPositions(skeleton.pattern).length;
    var fills = [];
    for (var i = 0; i < slotCount; i++) fills.push(null);
    BW.state.play = {
      fills: fills,
      ghosts: {},
      activeSlot: 0,
      raised: [],
      streak: 0,
      timeLeft: currentVault().seconds,
      whispersUsed: 0,
      narration: startNarration(skeleton),
      banner: null,
      phase: 'playing',
      shake: false
    };
  };

  BW.setupSkeletonAt = function (skeletonIndex) {
    BW.state.vault.skeletonIndex = skeletonIndex;
    BW.setupSkeleton();
  };

  // The letters a raise would use: typed fills win, ghost hints stand in
  // for slots the player has not typed over yet.
  function effectiveFills() {
    var play = BW.state.play;
    return play.fills.map(function (fill, i) {
      return fill || play.ghosts[i] || null;
    });
  }

  function raisedWords() {
    return BW.state.play.raised.map(function (r) { return r.word; });
  }

  function pruneGhosts() {
    var play = BW.state.play;
    var skeleton = currentSkeleton();
    var done = raisedWords();
    Object.keys(play.ghosts).forEach(function (key) {
      var slot = Number(key);
      var letter = play.ghosts[key];
      var pos = BW.slotPositions(skeleton.pattern)[slot];
      var stillUseful = skeleton.words.some(function (entry) {
        return done.indexOf(entry.word) === -1 && entry.word[pos] === letter;
      });
      if (!stillUseful) delete play.ghosts[key];
    });
  }

  // The one path every raised word takes into the ledger, in live play
  // and in staged shots alike.
  BW.applyRaise = function (entry, points) {
    var state = BW.state;
    state.play.raised.push({ word: entry.word, tier: entry.tier, points: points });
    state.vault.score += points;
    state.vault.raises++;
    state.vault.validRaises++;
    state.play.streak++;
    if (state.play.streak > state.vault.bestStreak) state.vault.bestStreak = state.play.streak;
    if (state.play.streak > state.progress.bestStreak) state.progress.bestStreak = state.play.streak;
    var id = state.vault.index + ':' + state.vault.skeletonIndex + ':' + entry.word;
    if (state.progress.raisedWords.indexOf(id) === -1) state.progress.raisedWords.push(id);
    saveProgress();
  };

  BW.pushResult = function (pattern, raised, sleeping, timeBonus) {
    BW.state.vault.results.push({
      pattern: pattern,
      raised: raised,
      sleeping: sleeping,
      timeBonus: timeBonus || 0
    });
  };

  function recordCurrentResult(timeBonus) {
    var skeleton = currentSkeleton();
    var done = raisedWords();
    var sleeping = skeleton.words.filter(function (entry) {
      return done.indexOf(entry.word) === -1;
    });
    BW.pushResult(skeleton.pattern, BW.state.play.raised.slice(), sleeping, timeBonus);
    if (sleeping.length === 0) {
      var id = BW.state.vault.index + ':' + BW.state.vault.skeletonIndex;
      if (BW.state.progress.cracked.indexOf(id) === -1) BW.state.progress.cracked.push(id);
      saveProgress();
    }
  }

  function gradeFor(pct, accuracy) {
    if (pct >= 0.9 && accuracy >= 0.85) return 'S';
    if (pct >= 0.75 && accuracy >= 0.7) return 'A';
    if (pct >= 0.5) return 'B';
    return 'C';
  }

  var GRADE_RANK = { S: 4, A: 3, B: 2, C: 1 };

  BW.finishVault = function () {
    var state = BW.state;
    var vault = currentVault();
    var total = BW.vaultWordCount(vault);
    var raisedTotal = 0;
    state.vault.results.forEach(function (r) { raisedTotal += r.raised.length; });
    var pct = total ? raisedTotal / total : 0;
    var accuracy = state.vault.raises > 0 ? state.vault.validRaises / state.vault.raises : 1;
    var grade = gradeFor(pct, accuracy);
    state.vault.grade = grade;

    var oldGrade = state.progress.grades[state.vault.index];
    if (!oldGrade || GRADE_RANK[grade] > GRADE_RANK[oldGrade]) {
      state.progress.grades[state.vault.index] = grade;
    }
    if (state.vault.score > (state.progress.best[state.vault.index] || 0)) {
      state.progress.best[state.vault.index] = state.vault.score;
    }
    if (state.vault.index + 1 < BW.VAULTS.length && state.progress.unlocked <= state.vault.index + 1) {
      state.progress.unlocked = state.vault.index + 2;
      state.vault.newlyUnlocked = true;
    }
    saveProgress();
    state.screen = 'debrief';
    BW.render(state);
  };

  function advanceAfterBanner() {
    var state = BW.state;
    state.vault.skeletonIndex++;
    if (state.vault.skeletonIndex >= currentVault().skeletons.length) {
      BW.finishVault();
    } else {
      BW.setupSkeleton();
      BW.render(state);
    }
  }

  function completeSkeleton(cracked) {
    var state = BW.state;
    var play = state.play;
    var skeleton = currentSkeleton();
    var timeBonus = cracked ? 2 * Math.floor(play.timeLeft) : 0;
    state.vault.score += timeBonus;
    state.vault.timeBonus += timeBonus;
    recordCurrentResult(timeBonus);
    play.phase = 'banner';
    if (cracked) {
      play.banner = {
        title: 'SKELETON CRACKED',
        text: 'Every word in ' + skeleton.pattern + ' is raised. Time bonus +' + timeBonus + '.'
      };
    } else {
      var done = raisedWords();
      var sleeping = skeleton.words.filter(function (e) { return done.indexOf(e.word) === -1; });
      var names = sleeping.map(function (e) { return e.word; }).join(', ');
      play.banner = {
        title: 'THE SKELETON SEALS',
        text: names + (sleeping.length === 1 ? ' still sleeps' : ' still sleep') + ' in ' + skeleton.pattern + '.'
      };
    }
    BW.render(state);
    if (!state.shotMode) {
      window.setTimeout(advanceAfterBanner, 1400);
    }
  }

  function shakeOnce() {
    var state = BW.state;
    state.play.shake = true;
    BW.render(state);
    if (!state.shotMode) {
      window.setTimeout(function () {
        if (BW.state.play) {
          BW.state.play.shake = false;
          BW.render(BW.state);
        }
      }, 380);
    }
  }

  function raiseNarration(entry) {
    var play = BW.state.play;
    var line;
    if (entry.tier === 'rare') line = entry.word + ' — a rare bone, raised from the deepest dark.';
    else if (entry.tier === 'deep') line = entry.word + ' rises, a deep word few would find.';
    else if (play.streak >= 3) line = entry.word + ' joins the ledger — the streak burns on.';
    else line = entry.word + ' is raised. The ledger grows.';
    if (BW.sleepingCount() > 0) line += ' ' + BW.sleepingSentence();
    return line;
  }

  // Prices the decision the moment the bones spell a complete word: a
  // sleeping word is worth its points plus the current streak bonus, a
  // word that does not sleep here is named as such, and a word already
  // in the ledger keeps the gentle no-penalty wording.
  BW.composedNarration = function (word) {
    var skeleton = currentSkeleton();
    var entry = null;
    skeleton.words.forEach(function (e) { if (e.word === word) entry = e; });
    if (entry && raisedWords().indexOf(word) !== -1) {
      return "'" + word + "' already rests in the ledger — no penalty.";
    }
    if (!entry) {
      return word + ' — no such word sleeps in ' + skeleton.pattern + '.';
    }
    var points = BW.wordPoints(skeleton.pattern, entry) + BW.streakBonus(BW.state.play.streak);
    return word + ' — worth ' + points + ' with your streak. Raise it, or clear a slot. ' +
      BW.sleepingSentence();
  };

  function raiseWord() {
    var state = BW.state;
    var play = state.play;
    if (!play || play.phase !== 'playing') return;
    var skeleton = currentSkeleton();
    var eff = effectiveFills();
    if (eff.some(function (f) { return !f; })) {
      play.narration = 'Fill every bone before you raise.';
      shakeOnce();
      return;
    }
    var word = BW.composeWord(skeleton.pattern, eff);
    var entry = null;
    skeleton.words.forEach(function (e) { if (e.word === word) entry = e; });

    if (entry && raisedWords().indexOf(word) !== -1) {
      play.narration = "'" + word + "' already rests in the ledger — no penalty.";
      BW.render(state);
      return;
    }

    if (entry) {
      var points = BW.wordPoints(skeleton.pattern, entry) + BW.streakBonus(play.streak);
      BW.applyRaise(entry, points);
      play.fills = play.fills.map(function () { return null; });
      play.activeSlot = 0;
      pruneGhosts();
      var remaining = BW.sleepingCount();
      play.narration = raiseNarration(entry);
      if (remaining === 0) {
        completeSkeleton(true);
      } else {
        BW.render(state);
      }
      return;
    }

    state.vault.raises++;
    play.streak = 0;
    play.timeLeft = Math.max(0, play.timeLeft - 3);
    play.narration = "'" + word + "' does not sleep in these bones. The streak breaks. (−3s)";
    if (play.timeLeft <= 0) {
      completeSkeleton(false);
    } else {
      shakeOnce();
    }
  }

  function fillSlot(letter) {
    var state = BW.state;
    var play = state.play;
    if (!play || play.phase !== 'playing') return;
    play.fills[play.activeSlot] = letter;
    delete play.ghosts[play.activeSlot];
    var eff = effectiveFills();
    var next = eff.indexOf(null);
    if (next === -1) {
      var word = BW.composeWord(currentSkeleton().pattern, eff);
      play.narration = BW.composedNarration(word);
    } else {
      play.activeSlot = next;
    }
    BW.render(state);
  }

  function clearSlot() {
    var state = BW.state;
    var play = state.play;
    if (!play || play.phase !== 'playing') return;
    var target = play.activeSlot;
    if (!play.fills[target] && !play.ghosts[target]) {
      for (var i = target - 1; i >= 0; i--) {
        if (play.fills[i] || play.ghosts[i]) { target = i; break; }
      }
    }
    play.fills[target] = null;
    delete play.ghosts[target];
    play.activeSlot = target;
    BW.render(state);
  }

  function useWhisper() {
    var state = BW.state;
    var play = state.play;
    if (!play || play.phase !== 'playing') return;
    if (play.whispersUsed >= 2) {
      play.narration = 'The bones have whispered twice already — no more hints here.';
      BW.render(state);
      return;
    }
    var skeleton = currentSkeleton();
    var slots = BW.slotPositions(skeleton.pattern);
    var done = raisedWords();
    var eff = effectiveFills();
    var chosen = null;
    for (var w = 0; w < skeleton.words.length && !chosen; w++) {
      var entry = skeleton.words[w];
      if (done.indexOf(entry.word) !== -1) continue;
      for (var s = 0; s < slots.length; s++) {
        if (eff[s] !== entry.word[slots[s]] && !play.ghosts[s]) {
          chosen = { slot: s, letter: entry.word[slots[s]] };
          break;
        }
      }
    }
    if (!chosen) {
      play.narration = 'The bones have nothing left to whisper.';
      BW.render(state);
      return;
    }
    play.ghosts[chosen.slot] = chosen.letter;
    play.whispersUsed++;
    state.vault.score = Math.max(0, state.vault.score - 15);
    play.narration = "A whisper stirs: one bone breathes '" + chosen.letter + "'. (−15)";
    BW.render(state);
  }

  function moveSlot(delta) {
    var play = BW.state.play;
    if (!play || play.phase !== 'playing') return;
    var count = play.fills.length;
    play.activeSlot = (play.activeSlot + delta + count) % count;
    BW.render(BW.state);
  }

  function onAction(action, target) {
    var state = BW.state;
    if (action === 'vowel') fillSlot(target.getAttribute('data-v'));
    else if (action === 'slot') {
      if (state.play && state.play.phase === 'playing') {
        state.play.activeSlot = Number(target.getAttribute('data-i'));
        BW.render(state);
      }
    }
    else if (action === 'raise') raiseWord();
    else if (action === 'clear') clearSlot();
    else if (action === 'whisper') useWhisper();
    else if (action === 'vault') {
      var index = Number(target.getAttribute('data-i'));
      if (index < state.progress.unlocked) {
        BW.startVault(index);
        BW.render(state);
      }
    }
    else if (action === 'howto') { state.screen = 'howto'; BW.render(state); }
    else if (action === 'home') { state.screen = 'home'; BW.render(state); }
    else if (action === 'next-vault') {
      var next = state.vault.index + 1;
      if (next < BW.VAULTS.length) {
        BW.startVault(next);
        BW.render(state);
      }
    }
  }

  function onKey(event) {
    var state = BW.state;
    if (state.screen === 'howto' && event.key === 'Escape') {
      state.screen = 'home';
      BW.render(state);
      return;
    }
    if (state.screen !== 'play' || !state.play) return;
    var key = event.key;
    if (key === 'Enter') { raiseWord(); return; }
    if (key === 'Backspace') { event.preventDefault(); clearSlot(); return; }
    if (key === 'ArrowLeft') { moveSlot(-1); return; }
    if (key === 'ArrowRight' || key === 'Tab') { event.preventDefault(); moveSlot(1); return; }
    if (key.length === 1) {
      var letter = key.toUpperCase();
      if (letter === 'H') { useWhisper(); return; }
      if (BW.keyboardLetters(currentVault()).indexOf(letter) !== -1) fillSlot(letter);
    }
  }

  function tick() {
    var state = BW.state;
    if (state.shotMode || state.screen !== 'play' || !state.play) return;
    if (state.play.phase !== 'playing') return;
    state.play.timeLeft -= 0.1;
    if (state.play.timeLeft <= 0) {
      state.play.timeLeft = 0;
      completeSkeleton(false);
    } else {
      BW.render(state);
    }
  }

  function fitStage() {
    var stage = document.getElementById('stage');
    var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
  }

  // The same moves a player makes, exposed so screenshot staging can
  // play a run through the real rules instead of seeding numbers.
  BW.fillSlot = fillSlot;
  BW.raiseWord = raiseWord;
  BW.advanceAfterBanner = advanceAfterBanner;
  BW.sealCurrentSkeleton = function () {
    if (!BW.state.play) return;
    BW.state.play.timeLeft = 0;
    completeSkeleton(false);
  };

  document.addEventListener('DOMContentLoaded', function () {
    BW.state.progress = loadProgress();
    document.addEventListener('click', function (event) {
      var target = event.target.closest ? event.target.closest('[data-action]') : null;
      if (target && !target.disabled) onAction(target.getAttribute('data-action'), target);
    });
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', fitStage);
    fitStage();
    BW.render(BW.state);
    window.setInterval(tick, 100);
  });
})();
