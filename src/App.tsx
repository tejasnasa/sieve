import { useCallback, useEffect, useRef, useState } from 'react';
import { FormBuilder } from './builder/FormBuilder';
import { getVisibleFieldIds } from './domain/conditions';
import { CustomFields } from './expenses/CustomFields';
import { Footer } from './layout/Footer';
import { Hero } from './layout/Hero';
import { LogoMark } from './layout/Logo';
import { MeshBackdrop } from './layout/MeshBackdrop';
import { SectionHeader } from './layout/SectionHeader';
import { StatStrip } from './layout/StatStrip';
import { StorageBanner } from './layout/StorageBanner';
import { TopBar } from './layout/TopBar';
import { useLedger } from './state/useLedger';
import { Button } from './ui/Button';
import { EmptyState } from './ui/EmptyState';
import { Panel, PanelHeading } from './ui/Panel';
import { Tag } from './ui/Tag';
import { Toast } from './ui/Toast';
import type { ToastTone } from './ui/Toast';
import { CheckIcon } from './ui/icons';

interface ToastState {
  message: string;
  tone: ToastTone;
}

export default function App() {
  const ledger = useLedger();
  const loading = ledger.status === 'loading';
  const totalMinor = ledger.expenses.reduce((sum, expense) => sum + expense.amount, 0);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [previewValues, setPreviewValues] = useState<Record<string, string>>({});
  const [previewErrors, setPreviewErrors] = useState<Record<string, string>>({});

  const notify = useCallback((message: string, tone: ToastTone = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handlePreviewChange = useCallback((fieldId: string, value: string) => {
    setPreviewValues((prev) => ({ ...prev, [fieldId]: value }));
    setPreviewErrors((prev) => {
      if (!prev[fieldId]) return prev;
      const next = { ...prev };
      delete next[fieldId];
      return next;
    });
  }, []);

  const handleCheckPreview = useCallback(() => {
    const visibleIds = getVisibleFieldIds(ledger.fields, previewValues);
    const nextErrors: Record<string, string> = {};

    for (const field of ledger.fields) {
      if (!visibleIds.has(field.id)) continue;
      if (field.required && (previewValues[field.id] ?? '').trim() === '') {
        nextErrors[field.id] = `${field.label} is required.`;
      }
    }

    setPreviewErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      notify('All visible custom fields are valid.', 'success');
    }
  }, [ledger.fields, previewValues, notify]);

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
                <FormBuilder
                  fields={ledger.fields}
                  onSaveField={ledger.saveField}
                  onDeleteField={ledger.deleteField}
                  onMoveField={ledger.moveField}
                  onNotify={notify}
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
                {ledger.fields.length > 0 ? (
                  <div className="custom-fields-preview">
                    <p className="custom-fields-preview__note">
                      Live preview of your custom fields and conditional rules.
                    </p>
                    <CustomFields
                      fields={ledger.fields}
                      values={previewValues}
                      errors={previewErrors}
                      onChange={handlePreviewChange}
                    />
                    <div className="builder__footer">
                      <Button variant="ghost" size="sm" onClick={handleCheckPreview}>
                        Check required fields
                      </Button>
                    </div>
                  </div>
                ) : (
                  <EmptyState
                    icon={<LogoMark size={30} />}
                    title="Ready for your first expense"
                    description="Title, amount, payer, members, and your custom fields come together here — then every paisa is split and tracked."
                  />
                )}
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

      <Toast
        message={toast?.message ?? null}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
