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
  // Splits a narration line so its first sentence — the priced decision
  // or the event — can be set large while the follow-up stays smaller.
  function narrationHtml(text) {
    var cut = text.indexOf('. ');
    if (cut === -1) return '<span class="narration-lead">' + text + '</span>';
    return '<span class="narration-lead">' + text.slice(0, cut + 1) + '</span> ' +
      '<span class="narration-rest">' + text.slice(cut + 2) + '</span>';
  }

  // The how-to example: P_T at poster scale with E resting in the socket.
  function exampleTilesHtml() {
    return '<div class="tile tile-bone example-tile">P</div>' +
      '<div class="tile tile-slot slot-filled example-tile">E</div>' +
      '<div class="tile tile-bone example-tile">T</div>';
  }

  BW.skeletonTilesHtml = function (pattern, fills, ghosts, activeSlot, compact, tileHeight) {
    var slots = BW.slotPositions(pattern);
    var len = pattern.length;
    var tile, height, font;
    if (compact) {
      tile = 84;
      height = 84;
      font = 54;
    } else {
      tile = Math.min(tileHeight ? 252 : 212, Math.floor((844 - 10 * (len - 1)) / len));
      height = tileHeight || 284;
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

  // Phase framing for staged phase scenes: a poster ribbon naming the
  // phase, a scoring KPI band, priced decision cards and a depth band.
  // Every numeral reads from the scoring constants or from values the
  // staging derived from live state; these render only when a phase is
  // set, so live play keeps the keyboard and controls line.
  function phaseRibbonHtml(phase) {
    return '<div class="phase-ribbon' + (phase.kind === 'seal' ? ' phase-ribbon-seal' : '') + '">' +
      phase.ribbon + '</div>';
  }

  function kpiBandHtml() {
    return '<div class="kpi-band">' +
      '<span class="kpi-cell"><strong>' + BW.BASE_POINTS + '</strong><span>PER WORD</span></span>' +
      '<span class="kpi-cell"><strong>U ' + BW.VOWEL_POINTS.U + '</strong><span>VOWEL PTS</span></span>' +
      '<span class="kpi-cell"><strong>+' + BW.TIER_BONUS.rare + '</strong><span>RARE</span></span>' +
      '<span class="kpi-cell"><strong>+' + BW.TIER_BONUS.deep + '</strong><span>DEEP</span></span>' +
      '<span class="kpi-cell"><strong>+2/s</strong><span>TIME LEFT</span></span>' +
    '</div>';
  }

  function decisionCardsHtml(phase) {
    return '<div class="decision-cards">' +
      '<div class="decision-card decision-raise">' +
        '<div class="decision-title">TYPE ' + phase.ghostLetter + ' · RAISE ' + phase.sleepingWord + '</div>' +
        '<div class="decision-value">+' + phase.sleepingValue + '</div>' +
        '<div class="decision-sub">BEFORE THE SEAL</div></div>' +
      '<div class="decision-card decision-whisper">' +
        '<div class="decision-title">WHISPER −15</div>' +
        '<div class="decision-value">GHOST ' + phase.ghostLetter + '</div>' +
        '<div class="decision-sub">' + phase.whispersLeft + ' LEFT THIS SKELETON</div></div>' +
      '<div class="decision-card decision-seal">' +
        '<div class="decision-title">LET IT SEAL</div>' +
        '<div class="decision-value">' + phase.sleepingWord + ' SLEEPS</div>' +
        '<div class="decision-sub">NO RAISE · NO POINTS</div></div>' +
    '</div>';
  }

  function depthBandHtml() {
    return '<footer class="depth-band">' + BW.VAULTS.length + ' VAULTS · ' +
      BW.totalWords() + ' WORDS · ' + BW.totalSkeletons() + ' SKELETONS</footer>';
  }

  BW.renderPlayScreen = function (state) {
    var vault = BW.VAULTS[state.vault.index];
    var skeleton = vault.skeletons[state.vault.skeletonIndex];
    var play = state.play;
    var total = skeleton.words.length;
    var raisedCount = play.raised.length;
    var pct = Math.max(0, Math.min(100, (play.timeLeft / vault.seconds) * 100));
    var low = play.timeLeft <= 10 ? ' timer-low' : (play.timeLeft <= 25 ? ' timer-warn' : '');
    var whispersLeft = 2 - play.whispersUsed;

    var banner = '';
    if (play.banner) {
      banner = '<div class="banner"><div class="banner-title">' + play.banner.title + '</div>' +
        '<div class="banner-text">' + play.banner.text + '</div></div>';
    }

    var phase = state.phase || null;
    var lowerBand = '<div class="keyboard">' + vowelKeyboardHtml(vault) + '</div>';
    if (phase && phase.kind === 'raise') lowerBand = kpiBandHtml();
    else if (phase && phase.kind === 'seal') lowerBand = decisionCardsHtml(phase);
    var whisperBtn = '<button class="whisper-btn" data-action="whisper"' + (whispersLeft <= 0 ? ' disabled' : '') + '>' +
      'WHISPER −15<span class="whisper-sub">' + (whispersLeft > 0 ? whispersLeft + ' left this skeleton' : 'no whispers left') + '</span></button>';
    if (phase && phase.kind === 'seal') whisperBtn = '';
    var footer = (phase && phase.kind === 'seal')
      ? depthBandHtml()
      : '<footer class="controls-line">Type vowels or click · Enter raises · Backspace clears · H whispers · ←/→ picks a slot</footer>';

    return '<section class="screen play-screen' + (phase ? ' phase-screen' : '') + '">' +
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
          (phase ? phaseRibbonHtml(phase) : '') +
          '<div class="skeleton-row' + (play.shake ? ' shake' : '') + '">' +
            BW.skeletonTilesHtml(skeleton.pattern, play.fills, play.ghosts, play.activeSlot, false, phase ? 248 : 0) +
          '</div>' +
          '<div class="narration">' + narrationHtml(play.narration) + '</div>' +
          lowerBand +
        '</div>' +
        '<aside class="ledger-card">' +
          '<div class="ledger-head"><span>RAISED</span>' + pipsHtml(raisedCount, total) + '</div>' +
          '<div class="pips-line">' + raisedCount + ' of ' + total + ' raised</div>' +
          '<ul class="ledger">' + ledgerHtml(play, skeleton) + '</ul>' +
          '<div class="streak-row' + (play.streak === 0 ? ' streak-off' : '') + '">' + flameSvg() +
            '<span>STREAK ×' + play.streak + (play.streak > 0 ? ' · +' + BW.streakBonus(play.streak) : '') + '</span></div>' +
          whisperBtn +
          skeletonProgressHtml(state) +
        '</aside>' +
      '</div>' +
      footer +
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

    var medallion;
    var foot;
    if (locked) {
      medallion = '<div class="vault-lockbox">' + lockSvg() + '</div>';
      foot = '<div class="vault-inside">' + wordsHere + ' WORDS INSIDE</div>' +
        '<div class="vault-unlock">FINISH VAULT ' + BW.VAULTS[index - 1].numeral + ' TO OPEN</div>';
    } else if (grade) {
      medallion = '<div class="vault-grade"><span class="grade-letter">' + grade + '</span></div>';
      foot = '<div class="vault-bar"><div class="vault-bar-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="vault-best">BEST ' + BW.fmtNumber(progress.best[index] || 0) + '</div>' +
        '<div class="vault-enter">ENTER AGAIN →</div>';
    } else {
      medallion = '<div class="vault-go">→</div>';
      foot = '<div class="vault-bar"><div class="vault-bar-fill" style="width:' + pct + '%"></div></div>' +
        '<div class="vault-meta-line">' + vault.skeletons.length + ' SKELETONS · ' + vault.seconds + 's</div>' +
        '<div class="vault-enter vault-enter-now">ENTER →</div>';
    }

    return '<button class="vault-card' + (locked ? ' vault-is-locked' : '') + '" data-action="vault" data-i="' + index + '"' +
      (locked ? ' disabled' : '') + '>' +
      '<div class="vault-main">' +
        '<div class="vault-numeral">VAULT ' + vault.numeral + '</div>' +
        '<div class="vault-name">' + vault.name + '</div>' +
        (vault.yBone ? '<div class="vault-ybone">Y-BONE ACTIVE</div>' : '') +
        (locked ? '' : '<div class="vault-count">' + raisedHere + '/' + wordsHere + ' WORDS</div>') +
        foot +
      '</div>' + medallion +
    '</button>';
  }

  BW.renderHomeScreen = function (state) {
    var life = BW.lifetimeOf(state.progress);
    var cards = '';
    BW.VAULTS.forEach(function (vault, i) { cards += vaultCardHtml(state, i); });
    return '<section class="screen home-screen">' +
      '<div class="home-top">' +
        '<div class="wordmark home-wordmark">' + boneSvg('wordmark-bone') + '<span>BONEWORDS</span></div>' +
        '<button class="btn btn-gold" data-action="howto">HOW TO PLAY</button>' +
      '</div>' +
      '<h1 class="home-headline">' + BW.VAULTS.length + ' VAULTS · ' + BW.totalWords() + ' WORDS</h1>' +
      '<div class="vault-grid">' + cards + '</div>' +
      '<div class="lifetime-strip">' +
        '<span class="life-stat"><span class="life-label">WORDS RAISED</span><strong>' + life.words + '/' + BW.totalWords() + '</strong></span>' +
        '<span class="life-stat"><span class="life-label">CRACKED</span><strong>' + life.cracked + '/' + BW.totalSkeletons() + '</strong></span>' +
        '<span class="life-stat"><span class="life-label">BEST STREAK</span><strong>' + life.bestStreak + '</strong></span>' +
        '<span class="life-stat"><span class="life-label">TOTAL SCORE</span><strong>' + BW.fmtNumber(life.totalScore) + '</strong></span>' +
      '</div>' +
    '</section>';
  };

  BW.renderHowToScreen = function () {
    var petSkeleton = BW.VAULTS[0].skeletons[1];
    var petEntry = null;
    petSkeleton.words.forEach(function (entry) { if (entry.word === 'PET') petEntry = entry; });
    var petPoints = BW.wordPoints(petSkeleton.pattern, petEntry) + BW.streakBonus(0);
    var sleepingChips = '';
    petSkeleton.words.forEach(function (entry) {
      if (entry.word === 'PET') return;
      sleepingChips += '<span class="sleep-chip"><strong>' + entry.word + '</strong><em>' +
        BW.wordPoints(petSkeleton.pattern, entry) + '</em></span>';
    });
    var streakStep = BW.streakBonus(1);
    var streakMax = BW.streakBonus(5);
    return '<section class="screen howto-screen">' +
      '<header class="howto-head"><h2>RAISE EVERY WORD</h2>' +
        '<button class="btn btn-ghost" data-action="home">← BACK</button></header>' +
      '<div class="howto-cols">' +
        '<div class="howto-left">' +
          '<div class="example-box">' +
            '<div class="example-tiles">' + exampleTilesHtml() + '</div>' +
            '<div class="raised-chip"><strong>PET</strong><span>+' + petPoints + '</span><em>RAISED</em></div>' +
            '<div class="sleep-label">STILL SLEEPING IN P_T</div>' +
            '<div class="sleep-chips">' + sleepingChips + '</div>' +
            '<div class="slot-legend">' +
              '<span class="legend-item"><span class="mini-tile slot-filled">E</span>FILLED</span>' +
              '<span class="legend-item"><span class="mini-tile slot-empty">·</span>EMPTY</span>' +
              '<span class="legend-item"><span class="mini-tile slot-ghost">O</span>GHOST</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="howto-right">' +
          '<ol class="steps">' +
            '<li><span class="step-num">1</span><span class="step-text"><strong>FILL THE VOWEL BONES</strong>' +
              '<span>One skeleton hides many words</span></span></li>' +
            '<li><span class="step-num">2</span><span class="step-text"><strong>RAISE BEFORE IT SEALS</strong>' +
              '<span>Time out seals the rest asleep</span></span></li>' +
            '<li><span class="step-num">3</span><span class="step-text"><strong>STREAK PAYS UP TO +' + streakMax + '</strong>' +
              '<span>Each step adds +' + streakStep + '</span></span></li>' +
          '</ol>' +
          '<div class="score-chips">' +
            '<span class="score-chip"><strong>' + BW.BASE_POINTS + '</strong><span>PER WORD</span></span>' +
            '<span class="score-chip"><strong>U ' + BW.VOWEL_POINTS.U + '</strong><span>VOWEL PTS</span></span>' +
            '<span class="score-chip"><strong>+' + BW.TIER_BONUS.rare + '</strong><span>RARE</span></span>' +
            '<span class="score-chip"><strong>+' + BW.TIER_BONUS.deep + '</strong><span>DEEP</span></span>' +
            '<span class="score-chip score-chip-cost"><strong>−15</strong><span>WHISPER</span></span>' +
            '<span class="score-chip"><strong>+2/s</strong><span>TIME LEFT</span></span>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<footer class="howto-controls">TYPE A E I O U · ENTER RAISES · ⌫ CLEARS · H WHISPERS</footer>' +
    '</section>';
  };

  function debriefRowHtml(result) {
    var chips = '';
    var subtotal = result.timeBonus || 0;
    result.raised.forEach(function (r) {
      subtotal += r.points;
      chips += '<span class="word-chip"><strong>' + r.word + '</strong>' + tierChip(r.tier) + '<em>' + r.points + '</em></span>';
    });
    result.sleeping.forEach(function (entry) {
      chips += '<span class="word-chip word-sleeping"><strong>' + entry.word + '</strong><em>STILL SLEEPING</em></span>';
    });
    var state = result.sleeping.length === 0
      ? '<span class="row-state row-cracked">CRACKED +' + (result.timeBonus || 0) + '</span>'
      : '<span class="row-state row-sealed">SEALED</span>';
    return '<div class="debrief-row"><span class="debrief-pattern">' + result.pattern + '</span>' +
      '<span class="debrief-words">' + chips + '</span>' +
      '<span class="debrief-row-side">' + state + '<span class="row-total">' + subtotal + '</span></span></div>';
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
      banner = '<div class="unlock-banner"><strong>VAULT ' + next.numeral + ' UNLOCKED</strong><span>' + next.name + '</span></div>';
    }
    var nextBtn = state.vault.index + 1 < BW.VAULTS.length
      ? '<button class="btn btn-gold" data-action="next-vault">NEXT VAULT →</button>' : '';

    return '<section class="screen debrief-screen">' +
      '<header class="debrief-head">' +
        '<div class="grade-badge"><span class="grade-big">' + v.grade + '</span></div>' +
        '<div class="debrief-titles"><h2>VAULT ' + vault.numeral + ' — GRADE ' + v.grade + '</h2>' +
          '<div class="debrief-sub">' + vault.name + (state.ledgerPhase ? ' · PHASE 3 · THE LEDGER' : ' · THE LEDGER') + '</div></div>' +
        '<div class="debrief-score"><strong>' + BW.fmtNumber(v.score) + '</strong><span>VAULT SCORE</span></div>' +
      '</header>' +
      '<div class="debrief-main">' +
        '<div class="debrief-list">' + rows + '</div>' +
        '<aside class="debrief-side">' +
          '<ul class="totals">' +
            '<li><span>WORDS</span><strong>' + raisedTotal + '/' + total + '</strong></li>' +
            '<li><span>ACCURACY</span><strong>' + accuracy + '%</strong></li>' +
            '<li><span>BEST STREAK</span><strong>' + v.bestStreak + '</strong></li>' +
            '<li><span>TIME BONUS</span><strong>+' + v.timeBonus + '</strong></li>' +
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
