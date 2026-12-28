import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BalancesPanel } from './balances/BalancesPanel';
import { SettleUpPanel } from './balances/SettleUpPanel';
import { FormBuilder } from './builder/FormBuilder';
import { computeBalances, settleUp } from './domain/balances';
import { ExpenseForm } from './expenses/ExpenseForm';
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
import { Toast } from './ui/Toast';
import type { ToastTone } from './ui/Toast';

interface ToastState {
  message: string;
  tone: ToastTone;
}

export default function App() {
  const ledger = useLedger();
  const loading = ledger.status === 'loading';
  const totalMinor = useMemo(
    () => ledger.expenses.reduce((sum, expense) => sum + expense.amount, 0),
    [ledger.expenses],
  );

  const balances = useMemo(
    () => computeBalances(ledger.people, ledger.expenses),
    [ledger.people, ledger.expenses],
  );

  const transfers = useMemo(() => settleUp(balances), [balances]);

  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const editingExpense = useMemo(
    () =>
      editingExpenseId
        ? ledger.expenses.find((expense) => expense.id === editingExpenseId) ?? null
        : null,
    [editingExpenseId, ledger.expenses],
  );

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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
                  aside={
                    <Tag tone={editingExpense ? 'cyan' : 'accent'}>
                      {editingExpense ? 'Editing' : 'New expense'}
                    </Tag>
                  }
                />
                <ExpenseForm
                  people={ledger.people}
                  fields={ledger.fields}
                  editingExpense={editingExpense}
                  onSaveExpense={ledger.saveExpense}
                  onCancelEdit={() => setEditingExpenseId(null)}
                  onNotify={notify}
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
              description="See who paid, who owes, and up to n − 1 payments to square up. Balances read the final shares, so equal, percentage, and exact splits settle the same way."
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
                <BalancesPanel
                  people={ledger.people}
                  balances={balances}
                  hasExpenses={ledger.expenses.length > 0}
                  onAddPerson={ledger.addPerson}
                  onRenamePerson={ledger.renamePerson}
                  onRemovePerson={ledger.removePerson}
                  onNotify={notify}
                />
              </Panel>

              <Panel as="section" aria-labelledby="settle-up-heading" className="panel--settle">
                <PanelHeading
                  id="settle-up-heading"
                  title="Settle up"
                  aside={
                    <Tag tone="cyan">
                      {transfers.length}{' '}
                      {transfers.length === 1 ? 'payment' : 'payments'}
                    </Tag>
                  }
                />
                <SettleUpPanel people={ledger.people} transfers={transfers} />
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
