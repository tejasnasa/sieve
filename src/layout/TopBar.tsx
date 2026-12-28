import { SITE_LINKS } from '../config';
import { ButtonLink, IconLink } from '../ui/Button';
import { GitHubIcon } from '../ui/icons';
import { Logo } from './Logo';

const NAV_ITEMS = [
  { href: '#shape', label: 'Shape' },
  { href: '#split', label: 'Split' },
  { href: '#ledger', label: 'Ledger' },
] as const;

export function TopBar() {
  return (
    <header className="topbar">
      <div className="container topbar__inner">
        <Logo href="#top" className="topbar__brand" markSize={26} />

        <nav className="topbar__nav" aria-label="Page sections">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} className="topbar__link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="topbar__actions">
          <IconLink
            href={SITE_LINKS.github}
            label="Sieve on GitHub"
            icon={<GitHubIcon size={18} />}
            target="_blank"
            rel="noopener noreferrer"
          />
          <ButtonLink href="#expense-form" variant="primary" className="topbar__cta">
            Log expense
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}
