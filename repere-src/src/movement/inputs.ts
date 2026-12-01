import { applyRadialDeadZone } from './geo';
import type { MovementController } from './MovementController';

/**
 * Clavier : ZQSD (AZERTY) et WASD (QWERTY) désignent les mêmes touches physiques,
 * donc on lit `event.code` (KeyW, KeyA, KeyS, KeyD) qui ne dépend pas de la disposition.
 * Flèches haut/bas : avancer/reculer ; flèches gauche/droite : tourner. Maj : marcher plus vite.
 */
export function attachKeyboard(controller: MovementController): () => void {
  const down = new Set<string>();

  const update = () => {
    const fast = down.has('ShiftLeft') || down.has('ShiftRight');
    const force = fast ? 1 : 0.6;
    let x = 0;
    let y = 0;
    if (down.has('KeyW') || down.has('ArrowUp')) y += 1;
    if (down.has('KeyS') || down.has('ArrowDown')) y -= 1;
    if (down.has('KeyD')) x += 1;
    if (down.has('KeyA')) x -= 1;
    const m = Math.hypot(x, y);
    controller.setMove('keyboard', m ? { x: (x / m) * force, y: (y / m) * force } : { x: 0, y: 0 });

    let yaw = 0;
    if (down.has('ArrowRight')) yaw += 1;
    if (down.has('ArrowLeft')) yaw -= 1;
    controller.setTurn('keyboard', { yaw: yaw * (fast ? 1 : 0.7), pitch: 0 });
  };

  const handled = new Set([
    'KeyW', 'KeyA', 'KeyS', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight',
  ]);

  const isTyping = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
  };

  const onDown = (e: KeyboardEvent) => {
    if (!handled.has(e.code) || isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    // Phase de capture + stopPropagation : la visionneuse d'images peut avoir ses propres raccourcis clavier
    // (flèches = avancer), on les court-circuite pour garder notre logique de déplacement.
    e.preventDefault();
    e.stopPropagation();
    down.add(e.code);
    update();
  };
  const onUp = (e: KeyboardEvent) => {
    if (!down.delete(e.code)) return;
    e.stopPropagation();
    update();
  };
  const onBlur = () => {
    down.clear();
    update();
  };

  window.addEventListener('keydown', onDown, true);
  window.addEventListener('keyup', onUp, true);
  window.addEventListener('blur', onBlur);
  return () => {
    window.removeEventListener('keydown', onDown, true);
    window.removeEventListener('keyup', onUp, true);
    window.removeEventListener('blur', onBlur);
    onBlur();
  };
}

/**
 * Manette (API Gamepad) : stick gauche pour marcher, stick droit pour tourner la caméra.
 * L'API ne pousse pas d'événements pour les axes : on les lit à chaque image.
 */
export function attachGamepad(
  controller: MovementController,
  onConnectedChange?: (connected: boolean) => void,
): () => void {
  if (typeof navigator.getGamepads !== 'function') return () => {};
  let frame = 0;
  let wasActive = false;
  let connected = false;

  const poll = () => {
    const pads = navigator.getGamepads().filter((p): p is Gamepad => !!p && p.connected);
    const pad = pads[0];
    if (!!pad !== connected) {
      connected = !!pad;
      onConnectedChange?.(connected);
    }
    if (pad && pad.axes.length >= 2) {
      // Axe Y des sticks : négatif vers le haut.
      const move = applyRadialDeadZone(pad.axes[0] ?? 0, -(pad.axes[1] ?? 0));
      const look =
        pad.axes.length >= 4
          ? applyRadialDeadZone(pad.axes[2] ?? 0, -(pad.axes[3] ?? 0))
          : { x: 0, y: 0 };
      controller.setMove('gamepad', move);
      controller.setTurn('gamepad', { yaw: look.x, pitch: look.y });
      wasActive = true;
    } else if (wasActive) {
      controller.setMove('gamepad', { x: 0, y: 0 });
      controller.setTurn('gamepad', { yaw: 0, pitch: 0 });
      wasActive = false;
    }
    frame = requestAnimationFrame(poll);
  };
  frame = requestAnimationFrame(poll);
  return () => {
    cancelAnimationFrame(frame);
    controller.setMove('gamepad', { x: 0, y: 0 });
    controller.setTurn('gamepad', { yaw: 0, pitch: 0 });
  };
}
