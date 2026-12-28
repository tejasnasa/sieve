import type { ComponentPropsWithoutRef, ReactNode } from 'react';

export interface PanelProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  as?: 'div' | 'section' | 'article';
  corner?: boolean;
  children: ReactNode;
}

export function Panel({
  as: Tag = 'div',
  corner = true,
  className,
  children,
  ...rest
}: PanelProps) {
  return (
    <Tag {...rest} className={['panel', className ?? ''].filter(Boolean).join(' ')}>
      {corner ? <span className="panel__corner" aria-hidden="true" /> : null}
      {children}
    </Tag>
  );
}

export interface PanelHeadingProps {
  id?: string;
  title: ReactNode;
  aside?: ReactNode;
}

export function PanelHeading({ id, title, aside }: PanelHeadingProps) {
  return (
    <div className="panel__header">
      <h3 id={id} className="panel__title">
        {title}
      </h3>
      {aside ? <div className="panel__aside">{aside}</div> : null}
    </div>
  );
}
