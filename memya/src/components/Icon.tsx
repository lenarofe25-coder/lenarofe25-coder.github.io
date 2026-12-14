import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Icônes au trait, dessinées sur une grille de 24 : un seul style dans toute l'app. */
export type IconName =
  | 'home'
  | 'layers'
  | 'chart'
  | 'user'
  | 'back'
  | 'chevron'
  | 'up'
  | 'down'
  | 'plus'
  | 'check'
  | 'clock'
  | 'flame'
  | 'close'
  | 'calendar'
  | 'play'
  | 'lock'
  | 'repeat'
  | 'route'
  | 'archive'
  | 'trash'
  | 'spark'
  | 'cards'
  | 'quiz'
  | 'pen'
  | 'film'
  | 'doc'
  | 'upload'
  | 'pause'
  | 'prev'
  | 'next'
  | 'volume'
  | 'mute'
  | 'subtitles'
  | 'edit'
  | 'timer'
  | 'clipboard'
  | 'folder';

export function Icon({ name, size = 22, color, strokeWidth = 1.7 }: { name: IconName; size?: number; color: string; strokeWidth?: number }) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {(() => {
        switch (name) {
          case 'home':
            return <Path {...p} d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />;
          case 'layers':
            return (
              <>
                <Path {...p} d="m12 4 8.5 4.5L12 13 3.5 8.5z" />
                <Path {...p} d="m3.5 12.5 8.5 4.5 8.5-4.5" />
                <Path {...p} d="m3.5 16.5 8.5 4.5 8.5-4.5" />
              </>
            );
          case 'chart':
            return (
              <>
                <Path {...p} d="M4 20h16" />
                <Path {...p} d="M7 16v-4M12 16V7M17 16v-7" />
              </>
            );
          case 'user':
            return (
              <>
                <Circle {...p} cx="12" cy="8.5" r="3.8" />
                <Path {...p} d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
              </>
            );
          case 'back':
            return <Path {...p} d="M14.5 5.5 8 12l6.5 6.5" />;
          case 'up':
            return <Path {...p} d="m6 14.5 6-6 6 6" />;
          case 'down':
            return <Path {...p} d="m6 9.5 6 6 6-6" />;
          case 'chevron':
            return <Path {...p} d="m9.5 5.5 6.5 6.5-6.5 6.5" />;
          case 'plus':
            return <Path {...p} d="M12 5v14M5 12h14" />;
          case 'check':
            return <Path {...p} d="m5 12.5 4.5 4.5L19 7.5" />;
          case 'clock':
            return (
              <>
                <Circle {...p} cx="12" cy="12" r="8" />
                <Path {...p} d="M12 7.5V12l3 2" />
              </>
            );
          case 'flame':
            return <Path {...p} d="M12 20.5c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5 3.4-8.4 2 1.2 3 2.8 3.2 4.6 1-.6 1.6-1.6 1.8-2.9 2.1 1.7 3.6 4 3.6 6.7 0 3.2-2.4 5.6-6 5.6z" />;
          case 'close':
            return <Path {...p} d="M6 6l12 12M18 6 6 18" />;
          case 'calendar':
            return (
              <>
                <Rect {...p} x="4" y="5.5" width="16" height="14.5" rx="2.5" />
                <Path {...p} d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
              </>
            );
          case 'play':
            return <Path {...p} d="M8 5.5v13l10.5-6.5z" />;
          case 'lock':
            return (
              <>
                <Rect {...p} x="5" y="10.5" width="14" height="10" rx="2.5" />
                <Path {...p} d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
              </>
            );
          case 'repeat':
            return (
              <>
                <Path {...p} d="M5 11a7 7 0 0 1 12-4.9L19 8" />
                <Path {...p} d="M19 4v4h-4" />
                <Path {...p} d="M19 13a7 7 0 0 1-12 4.9L5 16" />
                <Path {...p} d="M5 20v-4h4" />
              </>
            );
          case 'route':
            return (
              <>
                <Circle {...p} cx="6" cy="18" r="2.2" />
                <Circle {...p} cx="18" cy="6" r="2.2" />
                <Path {...p} d="M8.2 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.8" />
              </>
            );
          case 'archive':
            return (
              <>
                <Rect {...p} x="3.5" y="4.5" width="17" height="4.5" rx="1.2" />
                <Path {...p} d="M5 9v9.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V9M10 13h4" />
              </>
            );
          case 'trash':
            return <Path {...p} d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 12.1a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4L17.5 7" />;
          case 'spark':
            return <Path {...p} d="M12 3.5c.5 4.3 2.2 6 6.5 6.5-4.3.5-6 2.2-6.5 6.5-.5-4.3-2.2-6-6.5-6.5 4.3-.5 6-2.2 6.5-6.5zM18.5 16c.2 1.6.9 2.3 2.5 2.5-1.6.2-2.3.9-2.5 2.5-.2-1.6-.9-2.3-2.5-2.5 1.6-.2 2.3-.9 2.5-2.5z" />;
          case 'cards':
            return (
              <>
                <Rect {...p} x="7.5" y="3.5" width="12" height="15" rx="2" />
                <Path {...p} d="M5 6.5a2 2 0 0 0-1.5 2V19a2 2 0 0 0 2 2h8.5a2 2 0 0 0 2-1.5" />
              </>
            );
          case 'quiz':
            return (
              <>
                <Circle {...p} cx="12" cy="12" r="8.5" />
                <Path {...p} d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4" />
                <Circle cx="12" cy="16.6" r="1" fill={color} />
              </>
            );
          case 'pen':
            return <Path {...p} d="M15.5 5.5 18.5 8.5M4 20l1-4.2L15.8 5a2 2 0 0 1 2.9 0l.3.3a2 2 0 0 1 0 2.9L8.2 19 4 20z" />;
          case 'film':
            return (
              <>
                <Rect {...p} x="3.5" y="5.5" width="17" height="13" rx="2.5" />
                <Path {...p} d="m10.5 9.5 4 2.5-4 2.5z" />
              </>
            );
          case 'folder':
            return <Path {...p} d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.2l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5v8.3A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18z" />;
          case 'doc':
            return (
              <>
                <Path {...p} d="M13.5 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5z" />
                <Path {...p} d="M13.5 3.5v5h5M9 13h6M9 16.5h4" />
              </>
            );
          case 'upload':
            return <Path {...p} d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9M5 14.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3.5" />;
          case 'pause':
            return <Path {...p} d="M9 6v12M15 6v12" strokeWidth={strokeWidth + 0.6} />;
          case 'prev':
            return <Path {...p} d="M6.5 6v12M18 6.5 10 12l8 5.5z" />;
          case 'next':
            return <Path {...p} d="M17.5 6v12M6 6.5l8 5.5-8 5.5z" />;
          case 'volume':
            return <Path {...p} d="M4.5 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />;
          case 'mute':
            return <Path {...p} d="M4.5 9.5v5h3.5l4.5 4v-13l-4.5 4zM16 9.5l5 5M21 9.5l-5 5" />;
          case 'subtitles':
            return (
              <>
                <Rect {...p} x="3.5" y="5.5" width="17" height="13" rx="2.5" />
                <Path {...p} d="M7 14.5h4M13.5 14.5H17M7 11h7" />
              </>
            );
          case 'edit':
            return <Path {...p} d="M4 20h4.5L19 9.5a2.1 2.1 0 0 0-3-3L5.5 17V20M13.5 9l1.5 1.5" />;
          case 'timer':
            return (
              <>
                <Circle {...p} cx="12" cy="13.5" r="7" />
                <Path {...p} d="M12 10v3.5l2 1.5M10 3.5h4" />
              </>
            );
          case 'clipboard':
            return (
              <>
                <Rect {...p} x="5.5" y="5" width="13" height="15.5" rx="2" />
                <Path {...p} d="M9 5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1M9 11h6M9 14.5h6M9 18h3.5" />
              </>
            );
        }
      })()}
    </Svg>
  );
}
