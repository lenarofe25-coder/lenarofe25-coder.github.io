import React, { useEffect, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import { Button } from './Button';
import type { IconName } from './Icon';

/**
 * Action sensible en deux temps : le premier appui arme le bouton, le second confirme.
 * Le bouton se désarme seul après quelques secondes. Pas de boîte de dialogue système.
 */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  icon,
  variant = 'secondary',
  style,
  testID,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  icon?: IconName;
  variant?: 'secondary' | 'ghost';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button
      testID={testID}
      compact
      icon={icon}
      label={armed ? confirmLabel : label}
      variant={armed ? 'danger' : variant}
      loading={busy}
      style={style}
      accessibilityHint={armed ? 'Appuyez pour confirmer' : 'Un second appui sera demandé pour confirmer'}
      onPress={async () => {
        if (!armed) return setArmed(true);
        setBusy(true);
        try {
          await onConfirm();
        } finally {
          setBusy(false);
          setArmed(false);
        }
      }}
    />
  );
}
