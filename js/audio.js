(function (NG) {
  'use strict';

  var ctx = null;
  var enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          ctx = new AudioCtx();
        } catch (e) {
          ctx = null;
        }
      }
    }
    if (ctx && ctx.state === 'suspended') {
      try { ctx.resume(); } catch (e) {}
    }
    return ctx;
  }

  function playTone(freq, dur, type, gainVal, slideTo) {
    var c = ensureCtx();
    if (!c) return;
    var now = c.currentTime;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(gainVal || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  NG.Audio = {
    isEnabled: function () { return enabled; },
    setEnabled: function (val) {
      enabled = !!val;
      if (enabled) this.pop();
    },
    toggle: function () {
      this.setEnabled(!enabled);
      return enabled;
    },
    pop: function () {
      playTone(540, 0.075, 'sine', 0.07, 760);
    },
    select: function () {
      playTone(660, 0.06, 'triangle', 0.06, 880);
    },
    paint: function () {
      playTone(420, 0.05, 'sine', 0.04, 490);
    },
    sparkle: function () {
      playTone(980, 0.09, 'triangle', 0.05, 1320);
      setTimeout(function () { playTone(1240, 0.1, 'sine', 0.045, 1660); }, 45);
    },
    sticker: function () {
      playTone(520, 0.08, 'sine', 0.07, 940);
    },
    camera: function () {
      playTone(880, 0.04, 'square', 0.045, 320);
      setTimeout(function () { playTone(1280, 0.07, 'sine', 0.06, 1520); }, 55);
    },
    magic: function () {
      var notes = [523, 659, 784, 1046];
      notes.forEach(function (n, idx) {
        setTimeout(function () {
          playTone(n, 0.12, 'triangle', 0.06, n * 1.06);
        }, idx * 55);
      });
    }
  };
})(window.NailGame = window.NailGame || {});
