import type { HTMLAttributes } from 'react';

export type TagTone = 'neutral' | 'accent' | 'cyan' | 'danger';

export interface TagProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: TagTone;
}

export function Tag({ tone = 'neutral', className, children, ...rest }: TagProps) {
  return (
    <span
      {...rest}
      className={['tag', `tag--${tone}`, className ?? ''].filter(Boolean).join(' ')}
    >
      {children}
    </span>
  );
}
