import { SITE_LINKS } from '../config';
import { BookIcon, GitHubIcon } from '../ui/icons';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__top">
          <div className="footer__brand">
            <Logo markSize={24} />
            <span className="footer__tagline">Local-first expense manager</span>
          </div>
          <div className="footer__links">
            <a
              className="footer__link"
              href={SITE_LINKS.github}
              target="_blank"
              rel="noopener noreferrer"
            >
              <GitHubIcon size={16} />
              GitHub
            </a>
            <a
              className="footer__link"
              href={SITE_LINKS.readme}
              target="_blank"
              rel="noopener noreferrer"
            >
              <BookIcon size={16} />
              README
            </a>
          </div>
        </div>
        <p className="footer__note">
          Your ledger stays in this browser — no account, no server, no tracking.
        </p>
      </div>
    </footer>
  );
}
