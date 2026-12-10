/* NEON RPG — bootstrap */
(function () {
  'use strict';
  const NR = window.NR;
  NR.Save.load();
  const game = (NR.game = new NR.Game(document.getElementById('game')));
  NR.UI.init(game);
  game.fx.shakeOn = NR.Save.data.settings.shake;
  if (NR.Save.data.stats.time > 0) document.getElementById('btnStart').textContent = '이어하기';
  addEventListener('beforeunload', () => NR.Save.save());
})();
