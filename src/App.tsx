import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BalancesPanel } from './balances/BalancesPanel';
import { SettleUpPanel } from './balances/SettleUpPanel';
import { FormBuilder } from './builder/FormBuilder';
import { computeBalances, settleUp } from './domain/balances';
import type { Expense } from './domain/types';
import { ExpenseForm } from './expenses/ExpenseForm';
import { ExpenseTable } from './expenses/ExpenseTable';
import { Footer } from './layout/Footer';
import { Hero } from './layout/Hero';
import { MeshBackdrop } from './layout/MeshBackdrop';
import { SectionHeader } from './layout/SectionHeader';
import { StatStrip } from './layout/StatStrip';
import { StorageBanner } from './layout/StorageBanner';
import { TopBar } from './layout/TopBar';
import { DEFAULT_SAMPLE_COUNT, useLedger } from './state/useLedger';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { Panel, PanelHeading } from './ui/Panel';
import { Tag } from './ui/Tag';
import { Toast } from './ui/Toast';
import type { ToastTone } from './ui/Toast';

interface ToastState {
  message: string;
  tone: ToastTone;
}

const numberFormatter = new Intl.NumberFormat('en-IN');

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

  const [tableResetSignal, setTableResetSignal] = useState(0);
  const [loadingSamples, setLoadingSamples] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [samplesConfirmOpen, setSamplesConfirmOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [pendingDeleteExpense, setPendingDeleteExpense] = useState<Expense | null>(null);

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

  useEffect(() => {
    if (editingExpenseId && !ledger.expenses.some((expense) => expense.id === editingExpenseId)) {
      setEditingExpenseId(null);
    }
  }, [editingExpenseId, ledger.expenses]);

  const runLoadSamples = useCallback(async () => {
    setLoadingSamples(true);
    try {
      const result = await ledger.loadSamples(DEFAULT_SAMPLE_COUNT);
      setSamplesConfirmOpen(false);
      setTableResetSignal((value) => value + 1);
      const rosterNote = result.createdRoster ? ' and created a sample roster' : '';
      notify(
        `Loaded ${numberFormatter.format(result.added)} sample expenses${rosterNote}.`,
        'success',
      );
    } catch {
      setSamplesConfirmOpen(false);
      notify('Could not load sample expenses in this browser.', 'danger');
    } finally {
      setLoadingSamples(false);
    }
  }, [ledger, notify]);

  const handleRequestLoadSamples = useCallback(() => {
    if (loadingSamples || clearingAll || loading) return;
    if (ledger.expenses.length > 0) {
      setSamplesConfirmOpen(true);
      return;
    }
    void runLoadSamples();
  }, [loadingSamples, clearingAll, loading, ledger.expenses.length, runLoadSamples]);

  const handleConfirmClearAll = useCallback(async () => {
    setClearingAll(true);
    try {
      await ledger.clearAll();
      setClearConfirmOpen(false);
      setEditingExpenseId(null);
      setPendingDeleteExpense(null);
      setTableResetSignal((value) => value + 1);
      notify('Cleared all expenses, custom fields, and people.', 'info');
    } catch {
      setClearConfirmOpen(false);
      notify('Could not clear saved data in this browser.', 'danger');
    } finally {
      setClearingAll(false);
    }
  }, [ledger, notify]);

  const handleConfirmDeleteExpense = useCallback(() => {
    if (!pendingDeleteExpense) return;
    const removed = ledger.removeExpense(pendingDeleteExpense.id);
    if (removed) {
      if (editingExpenseId === pendingDeleteExpense.id) {
        setEditingExpenseId(null);
      }
      notify(`Deleted "${pendingDeleteExpense.title}".`, 'info');
    }
    setPendingDeleteExpense(null);
  }, [pendingDeleteExpense, ledger, editingExpenseId, notify]);

  const handleEditExpense = useCallback((expenseId: string) => {
    setEditingExpenseId(expenseId);
  }, []);

  const handleRequestDeleteExpense = useCallback((expense: Expense) => {
    setPendingDeleteExpense(expense);
  }, []);

  const handleRequestClearAll = useCallback(() => {
    if (loadingSamples || clearingAll || loading) return;
    setClearConfirmOpen(true);
  }, [loadingSamples, clearingAll, loading]);

  const handleCancelEdit = useCallback(() => {
    setEditingExpenseId(null);
  }, []);

  const hasAnyData =
    ledger.expenses.length > 0 || ledger.fields.length > 0 || ledger.people.length > 0;

  return (
    <div className="site" id="top">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <MeshBackdrop />
      <TopBar />
      <StorageBanner error={ledger.storageError} onDismiss={ledger.dismissStorageError} />

      <main id="main" tabIndex={-1}>
        <Hero
          onLoadSamples={loading ? undefined : handleRequestLoadSamples}
          loadingSamples={loadingSamples}
        />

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
                  onCancelEdit={handleCancelEdit}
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
                    {numberFormatter.format(ledger.expenses.length)}{' '}
                    {ledger.expenses.length === 1 ? 'row' : 'rows'}
                  </Tag>
                }
              />
              <ExpenseTable
                expenses={ledger.expenses}
                people={ledger.people}
                fields={ledger.fields}
                activeExpenseId={editingExpenseId}
                resetSignal={tableResetSignal}
                loadingSamples={loadingSamples}
                clearingAll={clearingAll}
                hasAnyData={hasAnyData}
                onEditExpense={handleEditExpense}
                onRequestDeleteExpense={handleRequestDeleteExpense}
                onRequestLoadSamples={handleRequestLoadSamples}
                onRequestClearAll={handleRequestClearAll}
              />
            </Panel>
          </section>
        </div>
      </main>

      <Footer />

      <ConfirmDialog
        open={samplesConfirmOpen}
        title="Load 10,000 sample expenses?"
        description={`Add 10,000 sample expenses to the ${numberFormatter.format(ledger.expenses.length)} already here? Nothing existing will be replaced.`}
        confirmLabel="Add 10,000 samples"
        loading={loadingSamples}
        onConfirm={() => void runLoadSamples()}
        onClose={() => setSamplesConfirmOpen(false)}
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear all data?"
        description={`This permanently removes ${numberFormatter.format(ledger.expenses.length)} ${ledger.expenses.length === 1 ? 'expense' : 'expenses'}, ${numberFormatter.format(ledger.fields.length)} custom ${ledger.fields.length === 1 ? 'field' : 'fields'}, and ${numberFormatter.format(ledger.people.length)} ${ledger.people.length === 1 ? 'person' : 'people'} from this browser.`}
        confirmLabel="Clear all data"
        tone="danger"
        loading={clearingAll}
        onConfirm={() => void handleConfirmClearAll()}
        onClose={() => setClearConfirmOpen(false)}
      />

      <ConfirmDialog
        open={pendingDeleteExpense !== null}
        title="Delete expense?"
        description={
          pendingDeleteExpense
            ? `Delete "${pendingDeleteExpense.title}" from the ledger? Balances and settle-up payments will update immediately.`
            : undefined
        }
        confirmLabel="Delete expense"
        tone="danger"
        onConfirm={handleConfirmDeleteExpense}
        onClose={() => setPendingDeleteExpense(null)}
      />

      <Toast
        message={toast?.message ?? null}
        tone={toast?.tone}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
