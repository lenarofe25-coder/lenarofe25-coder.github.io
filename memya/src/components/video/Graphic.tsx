import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInLeft, useAnimatedStyle, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/Text';
import type { Graphic } from '@/domain/video/script';
import { fonts } from '@/theme/tokens';
import { SURFACE, type SurfacePalette } from './Sets';

/**
 * Ce qui s'écrit sur la surface du décor (tableau noir, tableau blanc, écran) : définition écrite
 * au rythme de la voix, liste qui se construit, étapes fléchées, comparaison, question, récap.
 * Toutes les tailles sont en unités du décor (k pixels par unité).
 */

/** Révèle un texte lettre à lettre sur une durée donnée ; à l'arrêt, le texte est entier. */
function useTypewriter(text: string, durationMs: number, run: boolean) {
  const [n, setN] = useState(run ? 0 : text.length);
  useEffect(() => {
    if (!run) {
      setN(text.length);
      return;
    }
    setN(0);
    const step = Math.max(16, durationMs / Math.max(1, text.length));
    const per = Math.max(1, Math.round(28 / step));
    const t = setInterval(() => {
      setN((x) => {
        if (x >= text.length) {
          clearInterval(t);
          return x;
        }
        return Math.min(text.length, x + per);
      });
    }, Math.max(28, step));
    return () => clearInterval(t);
  }, [text, durationMs, run]);
  return text.slice(0, n);
}

function Written({ text, durationMs, run, style, lines }: { text: string; durationMs: number; run: boolean; style: object; lines?: number }) {
  const shown = useTypewriter(text, durationMs, run);
  return (
    <Text style={style} numberOfLines={lines}>
      {shown}
      {/* le reste du texte, invisible, réserve la place et évite que les lignes bougent */}
      <Text style={{ opacity: 0 }}>{text.slice(shown.length)}</Text>
    </Text>
  );
}

/** Trait de craie ou de feutre qui se dessine sous un titre. */
function Underline({ color, width, k }: { color: string; width: number; k: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = 0;
    w.value = withDelay(250, withTiming(width, { duration: 600 }));
  }, [width, w]);
  const style = useAnimatedStyle(() => ({ width: w.value }));
  return <Animated.View style={[{ height: Math.max(1.5, 1.6 * k), borderRadius: k, backgroundColor: color }, style]} />;
}

const sizeFor = (text: string, big: number, small: number, limit: number) => (text.length > limit ? small : big);

export function GraphicView({
  graphic,
  palette,
  k,
  run,
  durationMs,
  picked,
}: {
  graphic: Graphic;
  palette: SurfacePalette;
  k: number;
  /** Lecture en cours : l'écriture s'anime. */
  run: boolean;
  durationMs: number;
  /** Proposition choisie par le spectateur (question interactive). */
  picked?: number | null;
}) {
  const fs = (n: number) => n * k;
  const ink = palette.ink;
  const body = (n = 8.6) => ({ fontFamily: palette.chalk ? fonts.medium : fonts.regular, color: ink, fontSize: fs(n), lineHeight: fs(n * 1.32) });
  const box = { position: 'absolute' as const, left: SURFACE.x * k, top: SURFACE.y * k, width: SURFACE.w * k, height: SURFACE.h * k, gap: 5 * k };
  const label = (text: string, color = palette.accent) => (
    <Text style={{ fontFamily: fonts.semibold, color, fontSize: fs(6.4), letterSpacing: fs(0.6), textTransform: 'uppercase' }}>{text}</Text>
  );

  switch (graphic.type) {
    case 'title':
      return (
        <View style={[box, { justifyContent: 'center' }]}>
          <Animated.View entering={FadeIn.duration(400)}>{label(graphic.kicker)}</Animated.View>
          <Animated.View entering={FadeInDown.duration(500).delay(100)}>
            <Text numberOfLines={3} style={{ fontFamily: fonts.display, color: ink, fontSize: fs(sizeFor(graphic.title, 19, 15, 34)), lineHeight: fs(sizeFor(graphic.title, 21, 17, 34)) }}>
              {graphic.title}
            </Text>
          </Animated.View>
          <Underline color={palette.accent} width={46 * k} k={k} />
        </View>
      );

    case 'definition':
      return (
        <View style={box}>
          {label('Définition')}
          <Text numberOfLines={2} style={{ fontFamily: fonts.display, color: palette.accent, fontSize: fs(sizeFor(graphic.term, 15, 12, 22)), lineHeight: fs(sizeFor(graphic.term, 17, 14, 22)) }}>
            {graphic.term}
          </Text>
          <Underline color={palette.line} width={60 * k} k={k} />
          <Written text={graphic.text} durationMs={durationMs * 0.75} run={run} style={body(graphic.text.length > 120 ? 7.8 : 8.8)} lines={7} />
        </View>
      );

    case 'bullets':
    case 'steps': {
      const steps = graphic.type === 'steps';
      const dense = graphic.items.length > 3;
      return (
        <View style={[box, { gap: (dense ? 4 : 6) * k }]}>
          {label(steps ? 'Étapes' : 'À retenir')}
          {graphic.items.map((item, i) => {
            const visible = i <= graphic.active || graphic.active < 0;
            if (!visible && !steps) return null;
            const current = i === graphic.active;
            const done = i < graphic.active;
            return (
              <Animated.View key={`${i}-${item}`} entering={FadeInLeft.duration(380)} style={{ flexDirection: 'row', gap: 5 * k, alignItems: 'flex-start', opacity: visible ? (current || graphic.active < 0 ? 1 : 0.62) : 0.25 }}>
                <View
                  style={{
                    width: fs(10),
                    height: fs(10),
                    marginTop: fs(0.6),
                    borderRadius: steps ? fs(5) : fs(2.5),
                    borderWidth: Math.max(1, 0.8 * k),
                    borderColor: current ? palette.accent : palette.line,
                    backgroundColor: current ? palette.accent : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {done && !steps ? (
                    <Svg width={fs(7)} height={fs(7)} viewBox="0 0 10 10">
                      <Path d="M2 5.4l2 2 4-4.6" stroke={ink} strokeWidth={1.6} fill="none" strokeLinecap="round" />
                    </Svg>
                  ) : (
                    <Text style={{ fontFamily: fonts.semibold, color: current ? '#FFFFFF' : ink, fontSize: fs(5.6), lineHeight: fs(7) }}>{steps ? i + 1 : '•'}</Text>
                  )}
                </View>
                <Text numberOfLines={dense ? 2 : 3} style={[body(dense ? 7.4 : 8.2), { flex: 1 }]}>
                  {visible ? item : ''}
                </Text>
              </Animated.View>
            );
          })}
        </View>
      );
    }

    case 'qa':
      return (
        <View style={box}>
          {label('Question de Sami')}
          <Animated.View entering={FadeIn.duration(300)} style={{ flexDirection: 'row', gap: 5 * k }}>
            <Text style={{ fontFamily: fonts.display, color: palette.accent, fontSize: fs(16), lineHeight: fs(16) }}>?</Text>
            <Text numberOfLines={3} style={[body(8.4), { flex: 1, fontFamily: fonts.semibold }]}>
              {graphic.question}
            </Text>
          </Animated.View>
          {graphic.answer ? (
            <>
              <Underline color={palette.line} width={50 * k} k={k} />
              <Written text={graphic.answer} durationMs={durationMs * 0.8} run={run} style={body(graphic.answer.length > 110 ? 7.6 : 8.4)} lines={6} />
            </>
          ) : null}
        </View>
      );

    case 'example':
      return (
        <View style={box}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 * k }}>
            <Svg width={fs(12)} height={fs(12)} viewBox="0 0 24 24">
              <Path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.8.6 1.1 1.4 1.1 2.2h5c0-.8.3-1.6 1.1-2.2A6 6 0 0 0 12 3z" stroke={palette.accent} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
            </Svg>
            {label('Exemple')}
          </View>
          {graphic.text ? (
            <Written text={graphic.text} durationMs={durationMs * 0.8} run={run} style={body(graphic.text.length > 130 ? 7.8 : 8.8)} lines={8} />
          ) : (
            <Text style={[body(12), { color: palette.soft }]}>…</Text>
          )}
        </View>
      );

    case 'warning':
      return (
        <View style={box}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 * k }}>
            <Svg width={fs(12)} height={fs(12)} viewBox="0 0 24 24">
              <Path d="M12 3l10 18H2z" stroke={palette.accent} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
              <Path d="M12 10v5M12 18v.4" stroke={palette.accent} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
            {label('Piège à éviter')}
          </View>
          <Written text={graphic.text} durationMs={durationMs * 0.8} run={run} style={body(graphic.text.length > 120 ? 7.8 : 8.6)} lines={8} />
        </View>
      );

    case 'compare':
      return (
        <View style={box}>
          {label('Ne pas confondre')}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 * k, marginTop: 2 * k }}>
            {[graphic.left, graphic.right].map((t, i) => (
              <React.Fragment key={t}>
                {i === 1 ? (
                  <Animated.View entering={ZoomIn.delay(350).duration(300)}>
                    <Text style={{ fontFamily: fonts.display, color: palette.accent, fontSize: fs(16) }}>≠</Text>
                  </Animated.View>
                ) : null}
                <Animated.View
                  entering={FadeInDown.delay(i * 250).duration(350)}
                  style={{ flex: 1, minHeight: fs(30), borderRadius: fs(4), borderWidth: Math.max(1, 0.8 * k), borderColor: palette.line, padding: fs(4), alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text numberOfLines={3} style={[body(8.2), { fontFamily: fonts.semibold, textAlign: 'center' }]}>
                    {t}
                  </Text>
                </Animated.View>
              </React.Fragment>
            ))}
          </View>
          <Animated.View entering={FadeIn.delay(700).duration(400)}>
            <Text numberOfLines={4} style={[body(7), { color: palette.soft }]}>
              {graphic.note}
            </Text>
          </Animated.View>
        </View>
      );

    case 'question':
      return (
        <View style={[box, { gap: 4 * k }]}>
          {label(graphic.reveal ? 'Correction' : 'À toi de jouer')}
          <Text numberOfLines={3} style={[body(graphic.prompt.length > 80 ? 7.4 : 8.2), { fontFamily: fonts.semibold }]}>
            {graphic.prompt}
          </Text>
          {graphic.choices.map((c, i) => {
            const right = graphic.reveal && graphic.answer === i;
            const mine = picked === i;
            const dim = graphic.reveal && !right;
            return (
              <Animated.View key={`${i}-${c}`} entering={FadeInDown.delay(i * 140).duration(280)} style={{ flexDirection: 'row', gap: 4 * k, alignItems: 'center', opacity: dim ? 0.45 : 1 }}>
                <View
                  style={{
                    width: fs(10),
                    height: fs(10),
                    borderRadius: fs(5),
                    borderWidth: Math.max(1, (mine ? 1.4 : 0.8) * k),
                    borderColor: right ? palette.accent : mine ? ink : palette.line,
                    backgroundColor: right ? palette.accent : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontFamily: fonts.semibold, color: right ? '#FFFFFF' : ink, fontSize: fs(5.6), lineHeight: fs(7) }}>{String.fromCharCode(65 + i)}</Text>
                </View>
                <Text numberOfLines={2} style={[body(7.6), { flex: 1, fontFamily: mine || right ? fonts.semibold : body().fontFamily }]}>
                  {c}
                </Text>
              </Animated.View>
            );
          })}
        </View>
      );

    case 'recap':
      return (
        <View style={[box, { gap: 5 * k }]}>
          {label('Récap')}
          {graphic.items.map((item, i) => (
            <Animated.View key={`${i}-${item}`} entering={FadeInLeft.delay(i * 500).duration(350)} style={{ flexDirection: 'row', gap: 5 * k, alignItems: 'flex-start' }}>
              <Animated.View entering={ZoomIn.delay(i * 500 + 250).duration(250)}>
                <Svg width={fs(10)} height={fs(10)} viewBox="0 0 10 10" style={{ marginTop: fs(0.6) }}>
                  <Path d="M2 5.4l2 2 4-4.6" stroke={palette.accent} strokeWidth={1.8} fill="none" strokeLinecap="round" />
                </Svg>
              </Animated.View>
              <Text numberOfLines={2} style={[body(7.6), { flex: 1 }]}>
                {item}
              </Text>
            </Animated.View>
          ))}
        </View>
      );
  }
}
