import { Footer } from './layout/Footer';
import { Hero } from './layout/Hero';
import { LogoMark } from './layout/Logo';
import { MeshBackdrop } from './layout/MeshBackdrop';
import { SectionHeader } from './layout/SectionHeader';
import { StatStrip } from './layout/StatStrip';
import { StorageBanner } from './layout/StorageBanner';
import { TopBar } from './layout/TopBar';
import { useLedger } from './state/useLedger';
import { EmptyState } from './ui/EmptyState';
import { Panel, PanelHeading } from './ui/Panel';
import { Tag } from './ui/Tag';
import { CheckIcon } from './ui/icons';

export default function App() {
  const ledger = useLedger();
  const loading = ledger.status === 'loading';
  const totalMinor = ledger.expenses.reduce((sum, expense) => sum + expense.amount, 0);

  return (
    <div className="site" id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <MeshBackdrop />
      <TopBar />
      <StorageBanner error={ledger.storageError} onDismiss={ledger.dismissStorageError} />

      <main id="main" tabIndex={-1}>
        <Hero />

        <div className="container">
          <StatStrip
            loading={loading}
            totalMinor={totalMinor}
            peopleCount={ledger.people.length}
            fieldCount={ledger.fields.length}
            expenseCount={ledger.expenses.length}
          />
        </div>

        <div className="container sections">
          <section id="shape" className="section" aria-labelledby="shape-heading">
            <SectionHeader
              index="01"
              label="Shape"
              headingId="shape-heading"
              title="Build the form you actually need."
              description="Start with the basics every expense shares, then add only the fields your team fills in — required, optional, or shown when another answer calls for it."
            />

            <div className="section-grid section-grid--builder">
              <Panel as="section" aria-labelledby="builder-heading" className="panel--builder">
                <PanelHeading
                  id="builder-heading"
                  title="Form builder"
                  aside={
                    <Tag tone="cyan">
                      {ledger.fields.length} {ledger.fields.length === 1 ? 'field' : 'fields'}
                    </Tag>
                  }
                />
                <EmptyState
                  icon={<LogoMark size={30} />}
                  title="No custom fields yet"
                  description="Add a field to capture the details your expenses need. Fields can be text, a number, a date, or a fixed list of options."
                />
              </Panel>

              <Panel
                as="section"
                id="expense-form"
                aria-labelledby="expense-form-heading"
                className="panel--form"
              >
                <PanelHeading
                  id="expense-form-heading"
                  title="Expense form"
                  aside={<Tag tone="accent">New expense</Tag>}
                />
                <EmptyState
                  icon={<LogoMark size={30} />}
                  title="Ready for your first expense"
                  description="Title, amount, payer, members, and your custom fields come together here — then every paisa is split and tracked."
                />
              </Panel>
            </div>
          </section>

          <section id="split" className="section" aria-labelledby="split-heading">
            <SectionHeader
              index="02"
              label="Split"
              headingId="split-heading"
              title="Follow every rupee."
              description="See who paid, who owes, and the shortest way to square up. Balances read the final shares, so equal, percentage, and exact splits settle the same way."
            />

            <div className="section-grid section-grid--balances">
              <Panel as="section" aria-labelledby="balances-heading" className="panel--balances">
                <PanelHeading
                  id="balances-heading"
                  title="Balances"
                  aside={
                    <Tag>
                      {ledger.people.length} {ledger.people.length === 1 ? 'person' : 'people'}
                    </Tag>
                  }
                />
                <EmptyState
                  icon={<LogoMark size={30} />}
                  title="No balances yet"
                  description="Balances appear here as soon as you log an expense. Each person's paid, share, and net will line up in one compact table."
                />
              </Panel>

              <Panel as="section" aria-labelledby="settle-up-heading" className="panel--settle">
                <PanelHeading
                  id="settle-up-heading"
                  title="Settle up"
                  aside={<Tag tone="cyan">0 transfers</Tag>}
                />
                <EmptyState
                  icon={<CheckIcon size={22} />}
                  title="Everyone is square"
                  description="When balances need settling, the shortest set of payments shows up here, largest debts first."
                />
              </Panel>
            </div>
          </section>

          <section id="ledger" className="section" aria-labelledby="ledger-heading">
            <SectionHeader
              index="03"
              label="Ledger"
              headingId="ledger-heading"
              title="Every row, nothing hidden."
              description="One scrollable table for the whole ledger: your custom columns, instant search, sortable headers, and 10,000 sample rows ready when you want to stress the sieve."
            />

            <Panel as="section" aria-labelledby="ledger-panel-heading" className="panel--ledger">
              <PanelHeading
                id="ledger-panel-heading"
                title="Ledger"
                aside={
                  <Tag tone="cyan">
                    {ledger.expenses.length} {ledger.expenses.length === 1 ? 'row' : 'rows'}
                  </Tag>
                }
              />
              <EmptyState
                icon={<LogoMark size={30} />}
                title="No expenses to sift yet"
                description="Log an expense above, or load the 10,000-row sample to see search and sorting work without a single page turn."
              />
            </Panel>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
