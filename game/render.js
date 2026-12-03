// BONEWORDS rendering: builds the DOM for the home, how-to, play and
// debrief screens from game state. Buttons carry data-action attributes;
// game.js owns the single click handler that answers them.
(function () {
  var BW = window.BW = window.BW || {};

  BW.fmtNumber = function (n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  BW.fmtTime = function (seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  };

  function boneSvg(cls) {
    return '<svg class="' + cls + '" viewBox="0 0 64 24" aria-hidden="true">' +
      '<path d="M10 4a5 5 0 1 1 4 8H50a5 5 0 1 1 4-8 5 5 0 1 1-4 8v0a5 5 0 1 1-4-8H14a5 5 0 1 1-4 8z" fill="currentColor"/></svg>';
  }

  function flameSvg() {
    return '<svg class="flame" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M12 2c1 4-3 5-3 8a3 3 0 0 0 6 0c0-1-.5-2-1-3 2 1 4 3.5 4 6.5A6 6 0 0 1 6 13.5C6 8 11 6 12 2z" fill="#e0a83c"/></svg>';
  }

  function lockSvg() {
    return '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M12 3a5 5 0 0 1 5 5v3h1a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h1V8a5 5 0 0 1 5-5zm0 3a2 2 0 0 0-2 2v3h4V8a2 2 0 0 0-2-2z" fill="currentColor"/></svg>';
  }

  function tierChip(tier) {
    if (tier === 'deep') return '<span class="tier tier-deep">DEEP</span>';
    if (tier === 'rare') return '<span class="tier tier-rare">RARE</span>';
    return '';
  }

  // The giant skeleton row: consonants are solid bone tiles, vowel slots
  // are sockets that show empty, gold-filled, or ghost-whispered states.
  BW.skeletonTilesHtml = function (pattern, fills, ghosts, activeSlot, compact) {
    var slots = BW.slotPositions(pattern);
    var len = pattern.length;
    var tile, height, font;
    if (compact) {
      tile = 84;
      height = 84;
      font = 54;
    } else {
      tile = Math.min(212, Math.floor((844 - 10 * (len - 1)) / len));
      height = 300;
      font = Math.round(tile * 0.8);
    }
    var html = '';
    var slotIndex = -1;
    for (var i = 0; i < len; i++) {
      var ch = pattern[i];
      if (ch !== '_') {
        html += '<div class="tile tile-bone" style="width:' + tile + 'px;height:' + height + 'px;font-size:' + font + 'px">' + ch + '</div>';
      } else {
        slotIndex++;
        var fill = fills[slotIndex];
        var ghost = ghosts[slotIndex];
        var cls = 'tile tile-slot';
        var letter = '';
        if (fill) { cls += ' slot-filled'; letter = fill; }
        else if (ghost) { cls += ' slot-ghost'; letter = ghost; }
        else { cls += ' slot-empty'; letter = '·'; }
        if (slotIndex === activeSlot) cls += ' slot-active';
        html += '<button class="' + cls + '" data-action="slot" data-i="' + slotIndex + '" style="width:' + tile + 'px;height:' + height + 'px;font-size:' + font + 'px" aria-label="vowel slot ' + (slotIndex + 1) + '">' + letter + '</button>';
      }
    }
    return html;
  };

  function pipsHtml(raised, total) {
    var html = '<span class="pips">';
    for (var i = 0; i < total; i++) {
      html += '<span class="pip' + (i < raised ? ' pip-on' : '') + '"></span>';
    }
    return html + '</span>';
  }

  function ledgerHtml(play, skeleton) {
    if (play.raised.length === 0) {
      return '<li class="ledger-empty">No words raised yet — the bones are quiet.</li>';
    }
    var html = '';
    play.raised.forEach(function (r, i) {
      html += '<li class="ledger-row' + (i === play.raised.length - 1 ? ' ledger-new' : '') + '">' +
        '<span class="ledger-word">' + r.word + '</span>' + tierChip(r.tier) +
        '<span class="ledger-points">+' + r.points + '</span></li>';
    });
    return html;
  }

  function skeletonStatus(state, index) {
    var result = state.vault.results[index];
    if (result) return result.sleeping.length === 0 ? 'cracked' : 'sealed';
    if (index === state.vault.skeletonIndex) return 'current';
    if (index < state.vault.skeletonIndex) return 'sealed';
    return 'upcoming';
  }

  function skeletonProgressHtml(state) {
    var vault = BW.VAULTS[state.vault.index];
    var pips = '';
    var cells = '';
    vault.skeletons.forEach(function (skeleton, i) {
      var status = skeletonStatus(state, i);
      var result = state.vault.results[i];
      var detail = '';
      if (result) detail = result.raised.length + '/' + (result.raised.length + result.sleeping.length);
      else if (status === 'current') detail = state.play.raised.length + '/' + skeleton.words.length;
      pips += '<span class="spip spip-' + status + '"></span>';
      cells += '<li class="progress-cell progress-cell-' + status + '">' +
        '<span class="spip spip-' + status + '"></span>' +
        '<span class="progress-pattern">' + skeleton.pattern + '</span>' +
        '<span class="progress-detail">' + detail + '</span></li>';
    });
    return '<div class="vault-progress">' +
      '<div class="progress-head"><span>SKELETONS</span><span class="progress-pips">' + pips + '</span></div>' +
      '<div class="progress-legend"><span class="status-cracked">cracked</span> · ' +
        '<span class="status-current">now</span> · <span class="status-sealed">sealed</span> · ' +
        '<span class="status-upcoming">waiting</span></div>' +
      '<ul class="progress-list">' + cells + '</ul></div>';
  }

  function vowelKeyboardHtml(vault) {
    var letters = BW.keyboardLetters(vault);
    var html = '';
    letters.forEach(function (letter) {
      html += '<button class="vkey' + (letter === 'Y' ? ' vkey-y' : '') + '" data-action="vowel" data-v="' + letter + '">' +
        '<span class="vkey-letter">' + letter + '</span>' +
        '<span class="vkey-points">' + BW.VOWEL_POINTS[letter] + ' pts</span></button>';
    });
    html += '<button class="raise-btn" data-action="raise">RAISE<span class="raise-sub">Enter</span></button>';
    html += '<button class="clear-btn" data-action="clear">CLEAR<span class="raise-sub">⌫</span></button>';
    return html;
  }

  BW.renderPlayScreen = function (state) {
    var vault = BW.VAULTS[state.vault.index];
    var skeleton = vault.skeletons[state.vault.skeletonIndex];
    var play = state.play;
    var total = skeleton.words.length;
    var raisedCount = play.raised.length;
    var pct = Math.max(0, Math.min(100, (play.timeLeft / vault.seconds) * 100));
    var low = play.timeLeft <= 10 ? ' timer-low' : '';
    var whispersLeft = 2 - play.whispersUsed;
    var sleeping = BW.sleepingCount(state);

    var banner = '';
    if (play.banner) {
      banner = '<div class="banner"><div class="banner-title">' + play.banner.title + '</div>' +
        '<div class="banner-text">' + play.banner.text + '</div></div>';
    }

    return '<section class="screen play-screen">' +
      '<header class="topbar">' +
        '<div class="wordmark">' + boneSvg('wordmark-bone') + '<span>BONEWORDS</span></div>' +
        '<div class="top-left">VAULT ' + vault.numeral + ' — ' + vault.name +
          '<span class="top-sub">Skeleton ' + (state.vault.skeletonIndex + 1) + ' of ' + vault.skeletons.length + '</span></div>' +
        '<div class="timer-wrap"><div class="timer-bar"><div class="timer-fill' + low + '" style="width:' + pct + '%"></div></div>' +
          '<div class="timer-text' + low + '">' + BW.fmtTime(play.timeLeft) + '</div></div>' +
        '<div class="score-box">SCORE<strong>' + BW.fmtNumber(state.vault.score) + '</strong></div>' +
      '</header>' +
      '<div class="play-main">' +
        '<div class="play-left">' +
          '<div class="skeleton-row' + (play.shake ? ' shake' : '') + '">' +
            BW.skeletonTilesHtml(skeleton.pattern, play.fills, play.ghosts, play.activeSlot) +
          '</div>' +
          '<div class="narration">' + play.narration + '</div>' +
          '<div class="keyboard">' + vowelKeyboardHtml(vault) + '</div>' +
        '</div>' +
        '<aside class="ledger-card">' +
          '<div class="ledger-head"><span>RAISED</span>' + pipsHtml(raisedCount, total) + '</div>' +
          '<div class="pips-line">' + raisedCount + ' of ' + total + ' raised</div>' +
          '<ul class="ledger">' + ledgerHtml(play, skeleton) + '</ul>' +
          '<div class="streak-row' + (play.streak === 0 ? ' streak-off' : '') + '">' + flameSvg() +
            '<span>STREAK ×' + play.streak + '</span></div>' +
          '<button class="whisper-btn" data-action="whisper"' + (whispersLeft <= 0 ? ' disabled' : '') + '>' +
            'WHISPER −15<span class="whisper-sub">' + (whispersLeft > 0 ? whispersLeft + ' left this skeleton' : 'no whispers left') + '</span></button>' +
          '<div class="sleeping-line">Still sleeping: ' + sleeping + '</div>' +
          skeletonProgressHtml(state) +
        '</aside>' +
      '</div>' +
      '<footer class="controls-line">Type vowels or click · Enter raises · Backspace clears · H whispers · ←/→ picks a slot</footer>' +
      banner +
    '</section>';
  };

  function vaultCardHtml(state, index) {
    var vault = BW.VAULTS[index];
    var progress = state.progress;
    var locked = index >= progress.unlocked;
    var grade = progress.grades[index];
    var raisedHere = progress.raisedWords.filter(function (id) {
      return id.indexOf(index + ':') === 0;
    }).length;
    var wordsHere = BW.vaultWordCount(vault);
    var pct = wordsHere ? Math.round((raisedHere / wordsHere) * 100) : 0;

    var foot;
    if (locked) {
      foot = '<div class="vault-locked">' + lockSvg() + '<span>LOCKED</span></div>';
    } else if (grade) {
      foot = '<div class="vault-grade"><span class="grade-letter">' + grade + '</span>' +
        '<span class="grade-best">best ' + BW.fmtNumber(progress.best[index] || 0) + '</span></div>' +
        '<div class="vault-bar"><div class="vault-bar-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="vault-enter">ENTER AGAIN →</div>';
    } else {
      foot = '<div class="vault-bar"><div class="vault-bar-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="vault-enter vault-enter-now">ENTER →</div>';
    }

    return '<button class="vault-card' + (locked ? ' vault-is-locked' : '') + '" data-action="vault" data-i="' + index + '"' +
      (locked ? ' disabled' : '') + '>' +
      '<div class="vault-numeral">VAULT ' + vault.numeral + '</div>' +
      '<div class="vault-name">' + vault.name + '</div>' +
      '<div class="vault-meta">' + vault.skeletons.length + ' skeletons · ' + wordsHere + ' words · ' + vault.seconds + 's each</div>' +
      (vault.yBone ? '<div class="vault-ybone">Y-bone active</div>' : '') +
      foot +
    '</button>';
  }

  BW.renderHomeScreen = function (state) {
    var life = BW.lifetimeOf(state.progress);
    var cards = '';
    BW.VAULTS.forEach(function (vault, i) { cards += vaultCardHtml(state, i); });
    return '<section class="screen home-screen">' +
      '<div class="home-head">' +
        '<div class="title-row">' + boneSvg('bone-mark') + '<h1>BONEWORDS</h1>' + boneSvg('bone-mark bone-flip') + '</div>' +
        '<p class="tagline">Every skeleton hides words. Raise them all.</p>' +
        '<button class="btn btn-gold" data-action="howto">HOW TO PLAY</button>' +
      '</div>' +
      '<div class="vault-grid">' + cards + '</div>' +
      '<div class="lifetime-strip">' +
        '<span>Words raised <strong>' + life.words + '/' + BW.totalWords() + '</strong></span>' +
        '<span>Skeletons cracked <strong>' + life.cracked + '/' + BW.totalSkeletons() + '</strong></span>' +
        '<span>Best streak <strong>' + life.bestStreak + '</strong></span>' +
        '<span>Total score <strong>' + BW.fmtNumber(life.totalScore) + '</strong></span>' +
      '</div>' +
    '</section>';
  };

  BW.renderHowToScreen = function () {
    var exampleTiles = BW.skeletonTilesHtml('P_T', ['E'], {}, -1, true);
    return '<section class="screen howto-screen">' +
      '<header class="howto-head"><h2>HOW TO PLAY</h2>' +
        '<button class="btn btn-ghost" data-action="home">← BACK</button></header>' +
      '<p class="twist">One skeleton, many words — fill the vowel bones and raise every word it hides.</p>' +
      '<div class="howto-cols">' +
        '<div class="howto-left">' +
          '<div class="example-box">' +
            '<div class="example-tiles">' + exampleTiles + '</div>' +
            '<div class="example-ledger"><span class="ledger-word">PET</span><span class="ledger-points">+50</span>' +
              '<span class="example-note">raised — PAT, PIT, POT and PUT still sleep in P_T</span></div>' +
          '</div>' +
          '<div class="slot-legend">' +
            '<div class="legend-item"><span class="mini-tile slot-filled">E</span>filled bone — your vowel</div>' +
            '<div class="legend-item"><span class="mini-tile slot-empty">·</span>empty socket — pick a vowel</div>' +
            '<div class="legend-item"><span class="mini-tile slot-ghost">O</span>whispered ghost — a hint</div>' +
          '</div>' +
          '<div class="controls-box"><h3>CONTROLS</h3>' +
            '<p>Type <strong>A E I O U</strong> (and <strong>Y</strong> in Vault VI) or click the vowel keys · ' +
            '<strong>Enter</strong> raises the word · <strong>Backspace</strong> clears · <strong>H</strong> whispers · ' +
            '<strong>←/→</strong> or click picks a slot.</p></div>' +
        '</div>' +
        '<div class="howto-right">' +
          '<div class="rules-box"><h3>THE RULES</h3><ul>' +
            '<li>Each skeleton hides several real words. Fill its vowel slots to raise them all before the timer seals it.</li>' +
            '<li>Consonants never change — only the vowel bones move.</li>' +
            '<li>Raise words back to back to build a streak: each step adds +10, up to +50.</li>' +
            '<li>A word that does not sleep in the skeleton breaks your streak and costs 3 seconds.</li>' +
            '<li>Whisper (−15 pts, twice per skeleton) ghost-fills one vowel of a word still sleeping.</li>' +
            '<li>Crack a skeleton early for a time bonus: +2 for every second left.</li>' +
            '<li>When time runs out the skeleton seals and its unraised words stay sleeping.</li>' +
            '<li>Finish a vault to unlock the next. Grades run S, A, B, C.</li>' +
          '</ul></div>' +
          '<div class="scoring-box"><h3>SCORING</h3>' +
            '<table class="score-table">' +
              '<tr><td>Every raised word</td><td>40</td></tr>' +
              '<tr><td>Vowels A · E · I · O · U · Y</td><td>10 · 10 · 15 · 15 · 25 · 30</td></tr>' +
              '<tr><td>Deep words</td><td>+20</td></tr>' +
              '<tr><td>Rare words</td><td>+45</td></tr>' +
              '<tr><td>Streak step</td><td>+10 (max +50)</td></tr>' +
              '<tr><td>Time bonus</td><td>+2 / second left</td></tr>' +
            '</table></div>' +
        '</div>' +
      '</div>' +
    '</section>';
  };

  function debriefRowHtml(result) {
    var chips = '';
    result.raised.forEach(function (r) {
      chips += '<span class="word-chip"><strong>' + r.word + '</strong>' + tierChip(r.tier) + '<em>' + r.points + '</em></span>';
    });
    result.sleeping.forEach(function (entry) {
      chips += '<span class="word-chip word-sleeping"><strong>' + entry.word + '</strong><em>still sleeping</em></span>';
    });
    return '<div class="debrief-row"><span class="debrief-pattern">' + result.pattern + '</span>' +
      '<span class="debrief-words">' + chips + '</span></div>';
  }

  BW.renderDebriefScreen = function (state) {
    var vault = BW.VAULTS[state.vault.index];
    var v = state.vault;
    var total = BW.vaultWordCount(vault);
    var raisedTotal = 0;
    v.results.forEach(function (r) { raisedTotal += r.raised.length; });
    var accuracy = v.raises > 0 ? Math.floor((v.validRaises / v.raises) * 100) : 100;
    var rows = '';
    v.results.forEach(function (r) { rows += debriefRowHtml(r); });

    var banner = '';
    if (v.newlyUnlocked && state.vault.index + 1 < BW.VAULTS.length) {
      var next = BW.VAULTS[state.vault.index + 1];
      banner = '<div class="unlock-banner">VAULT ' + next.numeral + ' — ' + next.name + ' UNLOCKED</div>';
    }
    var nextBtn = state.vault.index + 1 < BW.VAULTS.length
      ? '<button class="btn btn-gold" data-action="next-vault">NEXT VAULT →</button>' : '';

    return '<section class="screen debrief-screen">' +
      '<header class="debrief-head"><h2>VAULT ' + vault.numeral + ' — ' + vault.name + ' · LEDGER</h2></header>' +
      '<div class="debrief-main">' +
        '<div class="debrief-list">' + rows + '</div>' +
        '<aside class="debrief-side">' +
          '<div class="grade-badge"><span class="grade-big">' + v.grade + '</span><span class="grade-label">VAULT GRADE</span></div>' +
          '<ul class="totals">' +
            '<li><span>Words raised</span><strong>' + raisedTotal + '/' + total + '</strong></li>' +
            '<li><span>Accuracy</span><strong>' + accuracy + '%</strong></li>' +
            '<li><span>Best streak</span><strong>' + v.bestStreak + '</strong></li>' +
            '<li><span>Time bonus</span><strong>+' + v.timeBonus + '</strong></li>' +
            '<li class="totals-score"><span>Vault score</span><strong>' + BW.fmtNumber(v.score) + '</strong></li>' +
          '</ul>' +
          banner +
          '<div class="debrief-buttons">' + nextBtn +
            '<button class="btn btn-ghost" data-action="home">VAULTS</button></div>' +
        '</aside>' +
      '</div>' +
    '</section>';
  };

  BW.render = function (state) {
    var app = document.getElementById('app');
    if (state.screen === 'play') app.innerHTML = BW.renderPlayScreen(state);
    else if (state.screen === 'howto') app.innerHTML = BW.renderHowToScreen(state);
    else if (state.screen === 'debrief') app.innerHTML = BW.renderDebriefScreen(state);
    else app.innerHTML = BW.renderHomeScreen(state);
  };
})();
