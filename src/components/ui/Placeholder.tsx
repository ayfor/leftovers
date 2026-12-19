import type { ReactNode } from 'react';

import { AppText } from './AppText';
import { Screen } from './Screen';
import { ScreenTitle } from './ScreenTitle';
import { SectionLabel } from './SectionLabel';

export interface PlaceholderProps {
  title: string;
  /** Owning story, for example "L2". */
  story: string;
  children?: ReactNode;
  right?: ReactNode;
}

/** Route skeleton used by L0. The owning story replaces the whole screen. */
export function Placeholder({ title, story, children, right }: PlaceholderProps) {
  return (
    <Screen>
      <ScreenTitle right={right}>{title}</ScreenTitle>
      <SectionLabel>{`Coming in ${story}`}</SectionLabel>
      <AppText tone="muted">This screen is a placeholder. Story {story} fills it in.</AppText>
      {children}
    </Screen>
  );
}
