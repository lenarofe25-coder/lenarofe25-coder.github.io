import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { MovementController, type StepResult } from '../movement/MovementController';
import { attachGamepad, attachKeyboard } from '../movement/inputs';
import { getProvider } from '../streetview/provider';
import { ProviderAuthError } from '../streetview/types';
import { Joystick } from './Joystick';

export interface WalkerPosition {
  lat: number;
  lng: number;
  heading: number;
}

interface Props {
  /** Image de départ. Changer cette valeur recrée la vue (téléportation). */
  imageId: string;
  initialHeading?: number;
  onPositionChange?: (p: WalkerPosition) => void;
  /** Boutons et panneaux affichés par-dessus l'image. */
  children?: ReactNode;
}

const isTouchDevice = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

/**
 * Vue immersive plein écran (Mapillary), sans aucune commande native, pilotée au joystick,
 * au clavier, à la manette et (pour la caméra) en glissant la souris ou le doigt.
 */
export function StreetWalker({ imageId, initialHeading, onPositionChange, children }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<MovementController | null>(null);
  const positionCb = useRef(onPositionChange);
  positionCb.current = onPositionChange;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stepping, setStepping] = useState(false);
  const [blockedAt, setBlockedAt] = useState(0);
  const [gamepad, setGamepad] = useState(false);
  const [touch] = useState(isTouchDevice);

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    let cancelled = false;
    let cleanup: (() => void) | null = null;
    setLoading(true);
    setError(null);
    const provider = getProvider();

    provider
      .createView(el, { imageId, heading: initialHeading ?? 0 })
      .then((view) => {
        if (cancelled) {
          view.destroy();
          return;
        }
        const report = () => {
          const p = view.getPosition();
          if (p) positionCb.current?.({ lat: p.lat, lng: p.lng, heading: view.getPov().heading });
        };
        const offImage = view.onImageChange(() => {
          setLoading(false);
          report();
        });
        const offPov = view.onPovChange(report);
        if (view.getImageId()) {
          setLoading(false);
          report();
        }

        let blockedTimer = 0;
        const controller = new MovementController(view, provider, {
          onStepStart: () => setStepping(true),
          onStepEnd: (result: StepResult) => {
            // Le fondu se termine un peu après l'affichage de la nouvelle image.
            window.setTimeout(() => setStepping(false), 90);
            if (result === 'blocked') {
              window.clearTimeout(blockedTimer);
              setBlockedAt(Date.now());
              blockedTimer = window.setTimeout(() => setBlockedAt(0), 1200);
            }
          },
        });
        controllerRef.current = controller;
        const detachKeyboard = attachKeyboard(controller);
        const detachGamepad = attachGamepad(controller, setGamepad);
        const onHidden = () => document.hidden && controller.releaseAll();
        document.addEventListener('visibilitychange', onHidden);

        cleanup = () => {
          detachKeyboard();
          detachGamepad();
          document.removeEventListener('visibilitychange', onHidden);
          controller.destroy();
          offImage();
          offPov();
          window.clearTimeout(blockedTimer);
          controllerRef.current = null;
          view.destroy();
        };
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(
          e instanceof ProviderAuthError
            ? 'Jeton Mapillary refusé : vérifie VITE_MAPILLARY_TOKEN.'
            : 'Impossible d’afficher les images (WebGL ou réseau indisponible).',
        );
      });

    return () => {
      cancelled = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageId]);

  const onMoveStick = useCallback((v: { x: number; y: number }) => {
    controllerRef.current?.setMove('joystick', v);
  }, []);
  const onLookStick = useCallback((v: { x: number; y: number }) => {
    controllerRef.current?.setTurn('look-joystick', { yaw: v.x, pitch: v.y * 0.6 });
  }, []);

  return (
    <div className="walker">
      <div ref={container} className="walker-pano" data-testid="panorama" />
      <div className={`walker-fade${stepping || loading ? ' is-on' : ''}${loading ? ' is-loading' : ''}`} aria-hidden="true" />
      {error && (
        <div className="toast toast-error" role="alert">
          {error}
        </div>
      )}
      {blockedAt > 0 && (
        <div className="toast" role="status">
          Pas de route par ici
        </div>
      )}
      <Joystick side="left" label="Joystick de déplacement" hint="Marcher" onChange={onMoveStick} />
      {touch && <Joystick side="right" label="Joystick de caméra" hint="Regarder" onChange={onLookStick} color="#9ecbff" />}
      {gamepad && <div className="gamepad-badge">🎮 Manette connectée</div>}
      {children}
    </div>
  );
}
