import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { MovementController, type StepResult } from '../movement/MovementController';
import { attachGamepad, attachKeyboard } from '../movement/inputs';
import { Joystick } from './Joystick';

export interface WalkerPosition {
  lat: number;
  lng: number;
  heading: number;
}

interface Props {
  /** Panorama de départ. Changer cette valeur téléporte le joueur. */
  pano: string;
  initialHeading?: number;
  /** Masque les noms de rue peints sur la route (quiz). */
  hideRoadLabels?: boolean;
  onPositionChange?: (p: WalkerPosition) => void;
  /** Boutons et panneaux affichés par-dessus le panorama. */
  children?: ReactNode;
}

const isTouchDevice = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

/**
 * Panorama Street View plein écran, sans aucun contrôle natif, piloté au joystick,
 * au clavier, à la manette et (pour la caméra) en glissant la souris ou le doigt.
 */
export function StreetViewWalker({ pano, initialHeading, hideRoadLabels, onPositionChange, children }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const panoramaRef = useRef<google.maps.StreetViewPanorama | null>(null);
  const controllerRef = useRef<MovementController | null>(null);
  const positionCb = useRef(onPositionChange);
  positionCb.current = onPositionChange;

  const [stepping, setStepping] = useState(false);
  const [blockedAt, setBlockedAt] = useState(0);
  const [gamepad, setGamepad] = useState(false);
  const [touch] = useState(isTouchDevice);

  // Création unique du panorama et du contrôleur.
  useEffect(() => {
    if (!container.current) return;
    const panorama = new google.maps.StreetViewPanorama(container.current, {
      pano,
      pov: { heading: initialHeading ?? 0, pitch: 0 },
      zoom: 0,
      // Aucun contrôle natif : tout passe par nos commandes.
      disableDefaultUI: true,
      linksControl: false,
      clickToGo: false,
      panControl: false,
      addressControl: false,
      zoomControl: false,
      fullscreenControl: false,
      enableCloseButton: false,
      imageDateControl: false,
      motionTracking: false,
      motionTrackingControl: false,
      disableDoubleClickZoom: true,
      scrollwheel: false,
      showRoadLabels: !hideRoadLabels,
    });
    panoramaRef.current = panorama;

    const report = () => {
      const p = panorama.getPosition();
      if (p) positionCb.current?.({ lat: p.lat(), lng: p.lng(), heading: panorama.getPov().heading });
    };
    const listeners = [
      panorama.addListener('position_changed', report),
      panorama.addListener('pov_changed', report),
    ];

    let blockedTimer = 0;
    const controller = new MovementController(panorama, new google.maps.StreetViewService(), {
      onStepStart: () => setStepping(true),
      onStepEnd: (result: StepResult) => {
        // Le fondu se termine un peu après l'affichage du nouveau panorama.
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

    return () => {
      detachKeyboard();
      detachGamepad();
      document.removeEventListener('visibilitychange', onHidden);
      controller.destroy();
      listeners.forEach((l) => l.remove());
      window.clearTimeout(blockedTimer);
      controllerRef.current = null;
      panoramaRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Téléportation (nouvelle manche, nouveau lieu).
  useEffect(() => {
    const panorama = panoramaRef.current;
    if (!panorama || panorama.getPano() === pano) return;
    controllerRef.current?.releaseAll();
    panorama.setPano(pano);
    panorama.setPov({ heading: initialHeading ?? 0, pitch: 0 });
  }, [pano, initialHeading]);

  const onMoveStick = useCallback((v: { x: number; y: number }) => {
    controllerRef.current?.setMove('joystick', v);
  }, []);
  const onLookStick = useCallback((v: { x: number; y: number }) => {
    controllerRef.current?.setTurn('look-joystick', { yaw: v.x, pitch: v.y * 0.6 });
  }, []);

  return (
    <div className="walker">
      <div ref={container} className="walker-pano" data-testid="panorama" />
      <div className={`walker-fade${stepping ? ' is-on' : ''}`} aria-hidden="true" />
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
