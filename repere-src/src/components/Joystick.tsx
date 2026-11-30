import { useEffect, useRef } from 'react';
import nipplejs from 'nipplejs';
import type { MoveVector } from '../movement/geo';

interface Props {
  /** Reçoit le vecteur normalisé (x droite, y haut, longueur ≤ 1), `{0,0}` au relâchement. */
  onChange: (v: MoveVector) => void;
  side: 'left' | 'right';
  label: string;
  /** Légende courte sous le joystick. */
  hint?: string;
  color?: string;
}

/** Joystick virtuel nipplejs, fixe dans un coin de l'écran. */
export function Joystick({ onChange, side, label, hint, color = '#ffffff' }: Props) {
  const zone = useRef<HTMLDivElement>(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    if (!zone.current) return;
    const manager = nipplejs.create({
      zone: zone.current,
      mode: 'static',
      position: { left: '50%', top: '50%' },
      size: 120,
      color,
      restOpacity: 0.55,
      fadeTime: 120,
    });
    manager.on('move', (evt) => {
      const { vector } = evt.data;
      cb.current({ x: vector.x, y: vector.y });
    });
    manager.on('end', () => cb.current({ x: 0, y: 0 }));
    return () => {
      cb.current({ x: 0, y: 0 });
      manager.destroy();
    };
  }, [color]);

  return (
    <div
      ref={zone}
      className={`joystick joystick-${side}`}
      role="application"
      aria-label={label}
      data-testid={`joystick-${side}`}
    >
      <span className="joystick-hint">{hint}</span>
    </div>
  );
}
