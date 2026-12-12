// input.js — keyboard (arrows/WASD + tool keys) and mouse click-to-walk, translated to game intents.
const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
};

export function bindInput(canvas, game) {
  const held = new Set();
  window.addEventListener('keydown', e => {
    if (KEY_DIRS[e.code]) {
      e.preventDefault();
      held.add(e.code);
      game.intentMove(...KEY_DIRS[e.code]);
    } else if (e.code === 'Space') { e.preventDefault(); game.intentChalk(); }
    else if (e.code === 'KeyC') game.intentCompass();
    else if (e.code === 'Enter') game.intentConfirm();
    else if (e.code === 'KeyR') game.intentRestart();
    else if (e.code === 'KeyM') game.intentMute();
  });
  window.addEventListener('keyup', e => held.delete(e.code));
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (canvas.width / r.width);
    const py = (e.clientY - r.top) * (canvas.height / r.height);
    game.intentClick(px, py);
  });
  // Held-key repeat: poll each frame so holding a direction keeps walking smoothly.
  return function pollHeld() {
    for (const code of held) if (KEY_DIRS[code]) { game.intentMove(...KEY_DIRS[code]); break; }
  };
}
