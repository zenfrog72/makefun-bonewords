// BONEWORDS word data: 40 consonant skeletons across 6 vaults hiding 139
// real words, plus the scoring tables the game and the ledger share.
// A skeleton pattern uses "_" for each vowel slot the player must fill.
(function () {
  var BW = window.BW = window.BW || {};

  BW.VOWEL_POINTS = { A: 10, E: 10, I: 15, O: 15, U: 25, Y: 30 };
  BW.TIER_BONUS = { common: 0, deep: 20, rare: 45 };
  BW.BASE_POINTS = 40;
  BW.VOWELS = ['A', 'E', 'I', 'O', 'U'];

  function w(word, tier) {
    return { word: word, tier: tier || 'common' };
  }
  function sk(pattern, words) {
    return { pattern: pattern, words: words };
  }

  BW.VAULTS = [
    {
      numeral: 'I', name: 'SHALLOW GRAVES', seconds: 50, yBone: false,
      skeletons: [
        sk('B_T', [w('BAT'), w('BET'), w('BIT'), w('BOT'), w('BUT')]),
        sk('P_T', [w('PAT'), w('PET'), w('PIT'), w('POT'), w('PUT')]),
        sk('H_T', [w('HAT'), w('HIT'), w('HOT'), w('HUT')]),
        sk('B_G', [w('BAG'), w('BEG'), w('BIG'), w('BOG'), w('BUG')]),
        sk('S_T', [w('SAT'), w('SET'), w('SIT'), w('SOT', 'deep')]),
        sk('F_N', [w('FAN'), w('FEN', 'deep'), w('FIN'), w('FUN')])
      ]
    },
    {
      numeral: 'II', name: 'THE OSSUARY', seconds: 45, yBone: false,
      skeletons: [
        sk('C_T', [w('CAT'), w('COT'), w('CUT')]),
        sk('B_ND', [w('BAND'), w('BEND'), w('BIND'), w('BOND')]),
        sk('L_G', [w('LAG'), w('LEG'), w('LOG'), w('LUG')]),
        sk('M_T', [w('MAT'), w('MET'), w('MIT', 'deep'), w('MOT', 'deep')]),
        sk('B_LL', [w('BALL'), w('BELL'), w('BILL'), w('BOLL', 'deep'), w('BULL')]),
        sk('H_LL', [w('HALL'), w('HELL'), w('HILL'), w('HULL')]),
        sk('S_NG', [w('SANG'), w('SING'), w('SONG'), w('SUNG')])
      ]
    },
    {
      numeral: 'III', name: 'CATACOMBS', seconds: 40, yBone: false,
      skeletons: [
        sk('F_LL', [w('FALL'), w('FELL'), w('FILL'), w('FULL')]),
        sk('W_LL', [w('WALL'), w('WELL'), w('WILL')]),
        sk('T_LL', [w('TALL'), w('TELL'), w('TILL'), w('TOLL')]),
        sk('M_LL', [w('MALL'), w('MELL', 'deep'), w('MILL'), w('MOLL', 'deep'), w('MULL')]),
        sk('R_NG', [w('RANG'), w('RING'), w('RUNG')]),
        sk('P_N', [w('PAN'), w('PEN'), w('PIN'), w('PUN')]),
        sk('G_T', [w('GET'), w('GIT'), w('GOT'), w('GUT')])
      ]
    },
    {
      numeral: 'IV', name: 'THE DEEP VAULT', seconds: 35, yBone: false,
      skeletons: [
        sk('BL_ND', [w('BLAND'), w('BLEND'), w('BLIND'), w('BLOND')]),
        sk('PL_NK', [w('PLANK'), w('PLINK'), w('PLONK', 'deep'), w('PLUNK')]),
        sk('CL_NK', [w('CLANK'), w('CLINK'), w('CLONK', 'deep'), w('CLUNK')]),
        sk('CR_FT', [w('CRAFT'), w('CROFT', 'deep'), w('CRUFT', 'rare')]),
        sk('DR_NK', [w('DRANK'), w('DRINK'), w('DRUNK')]),
        sk('TR_CK', [w('TRACK'), w('TRICK'), w('TRUCK')]),
        sk('ST_RK', [w('STARK'), w('STIRK', 'rare'), w('STORK')])
      ]
    },
    {
      numeral: 'V', name: 'TWIN BONES', seconds: 40, yBone: false,
      skeletons: [
        sk('S_L_D', [w('SALAD'), w('SOLID')]),
        sk('M_R_L', [w('MORAL'), w('MURAL')]),
        sk('L_V_R', [w('LAVER', 'deep'), w('LEVER'), w('LIVER'), w('LOVER')]),
        sk('M_D_L', [w('MEDAL'), w('MODAL'), w('MODEL')]),
        sk('R_V_R', [w('RAVER', 'deep'), w('RIVER'), w('ROVER')]),
        sk('P_N_L', [w('PANEL'), w('PENAL')]),
        sk('C_R_T', [w('CARAT'), w('CARET')])
      ]
    },
    {
      numeral: 'VI', name: "THE KING'S TOMB", seconds: 35, yBone: true,
      skeletons: [
        sk('STR_NG', [w('STRING'), w('STRONG')]),
        sk('M_ST_R', [w('MASTER'), w('MISTER'), w('MUSTER')]),
        sk('C_NTR_L', [w('CENTRAL'), w('CONTROL')]),
        sk('M_SS_G_', [w('MESSAGE'), w('MASSAGE')]),
        sk('C_ST', [w('CAST'), w('CIST', 'rare'), w('COST'), w('CYST')]),
        sk('B_ND_G_', [w('BANDAGE'), w('BONDAGE')])
      ]
    }
  ];

  // Positions of the vowel slots inside a pattern, left to right.
  BW.slotPositions = function (pattern) {
    var out = [];
    for (var i = 0; i < pattern.length; i++) {
      if (pattern[i] === '_') out.push(i);
    }
    return out;
  };

  // The word a pattern makes with the given slot letters (null shows "_").
  BW.composeWord = function (pattern, fills) {
    var chars = pattern.split('');
    var slots = BW.slotPositions(pattern);
    for (var i = 0; i < slots.length; i++) {
      chars[slots[i]] = fills[i] || '_';
    }
    return chars.join('');
  };

  // Points for one hidden word before any streak bonus: the flat base,
  // each slot vowel's points, and the word's rarity tier bonus.
  BW.wordPoints = function (pattern, entry) {
    var pts = BW.BASE_POINTS;
    var slots = BW.slotPositions(pattern);
    for (var i = 0; i < slots.length; i++) {
      pts += BW.VOWEL_POINTS[entry.word[slots[i]]] || 0;
    }
    pts += BW.TIER_BONUS[entry.tier] || 0;
    return pts;
  };

  BW.vaultWordCount = function (vault) {
    var n = 0;
    vault.skeletons.forEach(function (s) { n += s.words.length; });
    return n;
  };

  BW.totalWords = function () {
    var n = 0;
    BW.VAULTS.forEach(function (v) { n += BW.vaultWordCount(v); });
    return n;
  };

  BW.totalSkeletons = function () {
    var n = 0;
    BW.VAULTS.forEach(function (v) { n += v.skeletons.length; });
    return n;
  };

  // Letters the keyboard offers in a vault: the five vowels, plus the
  // Y-bone once the King's Tomb opens.
  BW.keyboardLetters = function (vault) {
    return vault.yBone ? BW.VOWELS.concat(['Y']) : BW.VOWELS.slice();
  };
})();
