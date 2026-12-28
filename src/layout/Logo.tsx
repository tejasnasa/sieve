import type { SVGProps } from 'react';

export interface LogoMarkProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number;
}

export function LogoMark({ size = 28, className, ...rest }: LogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={['logo-mark', className ?? ''].filter(Boolean).join(' ')}
      {...rest}
    >
      <g fill="currentColor">
        <rect x="7" y="7" width="4" height="4" />
        <rect x="14" y="7" width="4" height="4" />
        <rect x="21" y="7" width="4" height="4" />
        <rect x="7" y="14" width="4" height="4" />
        <rect x="21" y="14" width="4" height="4" />
      </g>
      <rect x="14" y="14" width="4" height="4" fill="var(--accent)" />
      <rect x="14" y="21" width="4" height="4" fill="var(--cyan)" />
      <rect x="9.5" y="26" width="3" height="3" fill="currentColor" opacity="0.65" />
      <rect x="19.5" y="27" width="2.5" height="2.5" fill="currentColor" opacity="0.4" />
    </svg>
  );
}

export interface LogoProps {
  href?: string;
  className?: string;
  markSize?: number;
}

export function Logo({ href, className, markSize = 28 }: LogoProps) {
  const classes = ['logo', className ?? ''].filter(Boolean).join(' ');
  const content = (
    <>
      <LogoMark size={markSize} />
      <span className="logo__wordmark">sieve</span>
    </>
  );

  if (href) {
    return (
      <a href={href} className={classes} aria-label="Sieve — back to top">
        {content}
      </a>
    );
  }

  return <span className={classes}>{content}</span>;
}
