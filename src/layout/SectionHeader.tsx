export interface SectionHeaderProps {
  index: string;
  label: string;
  title: string;
  description: string;
  headingId: string;
}

export function SectionHeader({
  index,
  label,
  title,
  description,
  headingId,
}: SectionHeaderProps) {
  return (
    <header className="section-header">
      <div className="section-header__lead">
        <p className="section-header__eyebrow">
          <span className="section-header__index">{index}</span>
          <span aria-hidden="true">/</span>
          <span>{label}</span>
        </p>
        <h2 id={headingId} className="section-header__title">
          {title}
        </h2>
      </div>
      <p className="section-header__description">{description}</p>
    </header>
  );
}
