import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type Text, type TextLayoutEvent } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

import { AppText } from './AppText';

export interface ScreenTitleProps {
  children: string;
  /** Muted line under the title. */
  subtitle?: string;
  /** Element on the right of the title row (for example a settings link). */
  right?: ReactNode;
}

/** One rendered line of the title, relative to the title text box. */
interface LineBox {
  x: number;
  width: number;
  /** Bottom edge of the line box. */
  bottom: number;
}

/** The highlighter covers the lower third of each line, inset 4 from the line's bottom. */
const BAR_SHARE = 0.33;
const BAR_INSET = 4;

/**
 * Line boxes of a title on the web, where react-native-web has no onTextLayout. Each word is
 * measured with a DOM range (so the space a line breaks on is not counted) and the word boxes are
 * merged by line. Line index comes from the box's middle, so the bars sit on the same line grid as
 * the single-line case.
 */
function measureWebLines(node: unknown, lineHeight: number): LineBox[] | null {
  if (typeof document === 'undefined' || !(node instanceof HTMLElement)) return null;
  const base = node.getBoundingClientRect();
  const rects: DOMRect[] = [];
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    for (const word of (text.textContent ?? '').matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(text, word.index);
      range.setEnd(text, word.index + word[0].length);
      rects.push(...Array.from(range.getClientRects()));
    }
  }
  const byLine = new Map<number, { left: number; right: number }>();
  for (const rect of rects) {
    if (rect.width === 0) continue;
    const index = Math.max(0, Math.round((rect.top + rect.height / 2 - base.top - lineHeight / 2) / lineHeight));
    const line = byLine.get(index);
    byLine.set(index, {
      left: Math.min(line?.left ?? rect.left, rect.left),
      right: Math.max(line?.right ?? rect.right, rect.right),
    });
  }
  if (byLine.size === 0) return null;
  return [...byLine.entries()].map(([index, { left, right }]) => ({
    x: left - base.left,
    width: right - left,
    bottom: (index + 1) * lineHeight,
  }));
}

/**
 * Fraunces screen title with the accent "highlighter" bar behind the lower third of the text.
 * A title that wraps gets a bar under each line, cut to that line's width, so a long recipe name
 * reads as highlighted text rather than one bar stuck under the last line.
 */
export function ScreenTitle({ children, subtitle, right }: ScreenTitleProps) {
  const t = useTheme();
  const lineHeight = t.type.title.lineHeight;
  const textRef = useRef<ComponentRef<typeof Text>>(null);
  const [lines, setLines] = useState<LineBox[] | null>(null);

  const measureWeb = useCallback(() => {
    if (Platform.OS === 'web') setLines(measureWebLines(textRef.current, lineHeight));
  }, [lineHeight]);
  useEffect(measureWeb, [measureWeb, children]);

  const onTextLayout = (e: TextLayoutEvent) =>
    setLines(e.nativeEvent.lines.map((l) => ({ x: l.x, width: l.width, bottom: l.y + l.height })));

  const barHeight = Math.round(lineHeight * BAR_SHARE);
  const barStyle = [styles.bar, { backgroundColor: t.colors.accent, borderRadius: t.radius }];
  const bars = lines?.length ? (
    lines.map((line, i) => (
      <View
        key={i}
        testID={i === 0 ? 'screen-title-highlight' : undefined}
        style={[
          barStyle,
          { left: line.x - 4, width: line.width + 8, top: line.bottom - BAR_INSET - barHeight, height: barHeight },
        ]}
      />
    ))
  ) : (
    // Before the first layout (and in tests): one bar under the whole block.
    <View testID="screen-title-highlight" style={[barStyle, styles.fallback, { height: barHeight }]} />
  );

  return (
    <View style={{ gap: t.spacing.xs }}>
      <View style={styles.row}>
        <View style={styles.titleWrap}>
          {bars}
          <AppText
            ref={textRef}
            variant="title"
            accessibilityRole="header"
            onLayout={measureWeb}
            onTextLayout={onTextLayout}>
            {children}
          </AppText>
        </View>
        {right ? <View>{right}</View> : null}
      </View>
      {subtitle ? (
        <AppText variant="small" tone="muted">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleWrap: { alignSelf: 'flex-start', flexShrink: 1 },
  bar: { position: 'absolute', opacity: 0.85 },
  fallback: { left: -4, right: -4, bottom: BAR_INSET },
});
