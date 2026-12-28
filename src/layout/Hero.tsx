import { Button, ButtonLink } from '../ui/Button';
import { ArrowRightIcon, SamplesIcon } from '../ui/icons';

export interface HeroProps {
  onLoadSamples?: () => void;
  loadingSamples?: boolean;
}

export function Hero({ onLoadSamples, loadingSamples = false }: HeroProps) {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="container hero__inner">
        {/*<p className="hero__eyebrow">
          <span className="hero__prompt">&gt;</span>
          <span>sieve ledger --open</span>
          <span className="hero__caret" aria-hidden="true">
            _
          </span>
        </p>*/}

        <h1 id="hero-title" className="hero__title">
          <span className="hero__title-line">Every expense,</span>
          <span className="hero__title-line hero__title-line--gradient">sifted clean.</span>
        </h1>

        <p className="hero__subcopy">
          Build your own expense form, split any bill to the last paisa, and search 10,000
          rows without turning a page.
        </p>

        <div className="hero__actions">
          <ButtonLink
            href="#expense-form"
            variant="primary"
            iconRight={<ArrowRightIcon size={16} />}
          >
            Log an expense
          </ButtonLink>
          <Button
            variant="ghost"
            iconLeft={<SamplesIcon size={16} />}
            onClick={onLoadSamples}
            disabled={!onLoadSamples}
            loading={loadingSamples}
          >
            Load 10,000 samples
          </Button>
        </div>
      </div>
    </section>
  );
}
