'use client'

import { useState } from 'react'
import { Plus, Zap, X, Trash2, Layers } from 'lucide-react'
import { SubmitButton } from '@/components/SubmitButton'
import { CategorySelect } from '@/components/CategorySelect'
import { addTransaction, addBulkTransactions } from './actions'
import { createTemplate } from './template-actions'
import { useScrollLock } from '@/hooks/useScrollLock'

type Account = { id: string, name: string }
type Category = { id: string, name: string, type: string, parent_category_id?: string | null }
type BulkRow = { id: number; category_id: string; amount: string; note: string }

let _rowId = 0
const makeRow = (): BulkRow => ({ id: ++_rowId, category_id: '', amount: '', note: '' })

export function TransactionModals({ accounts, categories, isFab = false }: { accounts: Account[] | null, categories: Category[] | null, isFab?: boolean }) {
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [isShortcutOpen, setIsShortcutOpen] = useState(false)
  const [addType, setAddType] = useState('expense')
  const [shortcutType, setShortcutType] = useState('expense')

  // Bulk state
  const [isBulk, setIsBulk] = useState(false)
  const [bulkRows, setBulkRows] = useState<BulkRow[]>(() => [makeRow(), makeRow()])

  useScrollLock(isAddOpen || isShortcutOpen)

  const closeAdd = () => {
    setIsAddOpen(false)
    setIsBulk(false)
    setBulkRows([makeRow(), makeRow()])
  }

  const handleBulkToggle = (checked: boolean) => {
    setIsBulk(checked)
    if (checked) setBulkRows([makeRow(), makeRow()])
  }

  const addRow = () => setBulkRows(p => [...p, makeRow()])
  const removeRow = (id: number) =>
    setBulkRows(p => (p.length > 1 ? p.filter(r => r.id !== id) : p))
  const updateRow = (id: number, field: keyof Omit<BulkRow, 'id'>, val: string) =>
    setBulkRows(p => p.map(r => (r.id === id ? { ...r, [field]: val } : r)))

  const bulkTotal = bulkRows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0)
  const validRowCount = bulkRows.filter(r => parseFloat(r.amount) > 0).length

  return (
    <>
      {isFab ? (
        <button
          onClick={() => setIsAddOpen(true)}
          className="w-14 h-14 bg-primary text-primary-foreground rounded-full flex items-center justify-center shadow-lg hover:bg-indigo-500 hover:scale-105 transition-all duration-200"
          aria-label="Add Transaction"
        >
          <Plus className="w-6 h-6" />
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button 
            onClick={() => setIsAddOpen(true)}
            className="bg-primary text-primary-foreground font-medium rounded-md py-2 px-4 hover:bg-indigo-500 transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Transaction
          </button>

          <button 
            onClick={() => setIsShortcutOpen(true)}
            className="bg-secondary text-secondary-foreground font-medium rounded-md py-2 px-4 hover:bg-secondary/80 transition-colors flex items-center gap-2"
          >
            <Zap className="w-4 h-4" />
            Create Shortcut
          </button>
        </div>
      )}

      {/* ── Add Transaction Modal ── */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`bg-card border border-border rounded-xl shadow-lg w-full relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col ${isBulk ? 'max-w-2xl' : 'max-w-md'}`}>

            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-border bg-muted/30">
              <h2 className="text-lg font-semibold text-foreground">Add Transaction</h2>
              <button onClick={closeAdd} className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Bulk toggle */}
            <div className="px-5 pt-4 pb-0">
              <label htmlFor="bulk-toggle" className="flex items-center gap-2.5 cursor-pointer w-fit select-none group">
                <input
                  id="bulk-toggle"
                  type="checkbox"
                  checked={isBulk}
                  onChange={e => handleBulkToggle(e.target.checked)}
                  className="w-4 h-4 rounded border-input accent-primary cursor-pointer"
                />
                <span className="text-sm font-medium text-foreground flex items-center gap-1.5 group-hover:text-primary transition-colors">
                  <Layers className="w-3.5 h-3.5 text-primary" />
                  Bulk entry
                </span>
              </label>
            </div>

            {!isBulk ? (
              /* ── Single transaction form (existing UI unchanged) ── */
              <form action={async (formData) => {
                await addTransaction(formData)
                closeAdd()
              }} className="p-5 space-y-4 pt-3">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="type" className="block text-sm font-medium text-foreground mb-1">Type</label>
                    <select id="type" name="type" value={addType} onChange={(e) => setAddType(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                      <option value="transfer">Transfer</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="transaction_date" className="block text-sm font-medium text-foreground mb-1">Date</label>
                    <input 
                      type="date" 
                      id="transaction_date" 
                      name="transaction_date" 
                      required 
                      defaultValue={new Date().toISOString().split('T')[0]} 
                      onClick={(e) => (e.target as HTMLInputElement).showPicker?.()}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" 
                    />
                  </div>
                </div>
                
                <div>
                  <label htmlFor="account_id" className="block text-sm font-medium text-foreground mb-1">
                    {addType === 'transfer' ? 'From Account' : 'Account'}
                  </label>
                  <select id="account_id" name="account_id" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                    {accounts?.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>

                {addType === 'transfer' ? (
                  <div>
                    <label htmlFor="to_account_id" className="block text-sm font-medium text-foreground mb-1">To Account</label>
                    <select id="to_account_id" name="to_account_id" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                      <option value="">Select destination...</option>
                      {accounts?.map(a => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">Category (Optional)</label>
                    <CategorySelect categories={categories as any} transactionType={addType} />
                  </div>
                )}
                
                <div>
                  <label htmlFor="amount" className="block text-sm font-medium text-foreground mb-1">Amount</label>
                  <input type="number" step="0.01" id="amount" name="amount" required min="0.01" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" placeholder="0.00" />
                </div>

                <div>
                  <label htmlFor="note" className="block text-sm font-medium text-foreground mb-1">Note</label>
                  <input type="text" id="note" name="note" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" placeholder="Description" />
                </div>

                {addType === 'transfer' && (
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="apply_atm_fee" name="apply_atm_fee" value="true" className="rounded border-input text-primary focus:ring-primary" />
                    <label htmlFor="apply_atm_fee" className="text-sm font-medium text-foreground">Apply ATM Fee</label>
                  </div>
                )}

                <div className="pt-2">
                  <SubmitButton type="submit" pendingText="Adding..." className="w-full bg-primary text-primary-foreground font-medium rounded-md py-2 px-4 hover:bg-indigo-500 transition-colors flex items-center justify-center gap-2">
                    <Plus className="w-4 h-4" />
                    Add Transaction
                  </SubmitButton>
                </div>
              </form>
            ) : (
              /* ── Bulk transaction form ── */
              <form action={async (fd) => {
                await addBulkTransactions(fd)
                closeAdd()
              }} className="p-5 pt-3 space-y-4">

                {/* Shared fields: type, date, account */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
                  <div>
                    <label htmlFor="bulk-type" className="block text-xs font-medium text-foreground mb-1">Type</label>
                    <select id="bulk-type" name="type" value={addType} onChange={e => setAddType(e.target.value)} className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bulk-date" className="block text-xs font-medium text-foreground mb-1">Date</label>
                    <input
                      type="date"
                      id="bulk-date"
                      name="transaction_date"
                      required
                      defaultValue={new Date().toISOString().split('T')[0]}
                      onClick={e => (e.target as HTMLInputElement).showPicker?.()}
                      className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label htmlFor="bulk-account" className="block text-xs font-medium text-foreground mb-1">Account</label>
                    <select id="bulk-account" name="account_id" required className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                      {accounts?.map(a => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Column headers — desktop only */}
                <div className="hidden sm:flex items-center gap-2 px-3 text-xs font-medium text-muted-foreground">
                  <span className="w-5 shrink-0" />
                  <span className="flex-1">Category</span>
                  <span className="w-24 shrink-0">Amount</span>
                  <span className="w-28 shrink-0">Note</span>
                  <span className="w-7 shrink-0" />
                </div>

                {/* Serialised rows — read by server action */}
                <input type="hidden" name="rows" value={JSON.stringify(bulkRows)} />

                {/* Row list */}
                <div className="border border-border rounded-lg divide-y divide-border/50 max-h-[400px] overflow-y-auto">
                  {bulkRows.map((row, idx) => (
                      <div key={row.id} className="px-3 py-2.5 space-y-2 sm:space-y-0 sm:flex sm:items-center sm:gap-2">

                        {/* Mobile: top bar — row number + delete button */}
                        <div className="flex items-center justify-between sm:contents">
                          <span className="text-xs text-muted-foreground w-5 shrink-0 text-center tabular-nums">{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() => removeRow(row.id)}
                            disabled={bulkRows.length === 1}
                            className="sm:hidden flex items-center justify-center p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
                            aria-label="Remove row"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Category — same fancy dropdown as single form */}
                        <div className="w-full sm:flex-1 sm:min-w-0">
                          <CategorySelect
                            categories={categories}
                            transactionType={addType}
                            value={row.category_id}
                            onChange={id => updateRow(row.id, 'category_id', id)}
                          />
                        </div>

                        {/* Amount + Note — side by side on mobile, fixed-width on desktop */}
                        <div className="flex flex-col gap-2 sm:contents">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="Amount"
                            value={row.amount}
                            onChange={e => updateRow(row.id, 'amount', e.target.value)}
                            className="w-full sm:flex-none sm:w-24 sm:shrink-0 rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                          <input
                            type="text"
                            placeholder="Note"
                            value={row.note}
                            onChange={e => updateRow(row.id, 'note', e.target.value)}
                            className="w-full sm:flex-none sm:w-28 sm:shrink-0 rounded-md border border-input bg-background px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                          />
                        </div>

                        {/* Delete — desktop only (mobile has it in the top bar) */}
                        <button
                          type="button"
                          onClick={() => removeRow(row.id)}
                          disabled={bulkRows.length === 1}
                          className="hidden sm:flex w-7 shrink-0 items-center justify-center p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
                          aria-label="Remove row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                  ))}
                </div>

                {/* Add row button */}
                <button
                  type="button"
                  onClick={addRow}
                  className="text-sm text-primary hover:text-indigo-500 flex items-center gap-1.5 transition-colors font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add row
                </button>

                {/* Footer: total + submit */}
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <p className="text-sm text-muted-foreground">
                    Total: <span className="font-semibold text-foreground">{bulkTotal.toFixed(2)}</span>
                    {validRowCount > 0 && (
                      <span className="ml-2 text-xs">({validRowCount} {validRowCount === 1 ? 'entry' : 'entries'})</span>
                    )}
                  </p>
                  <SubmitButton
                    type="submit"
                    pendingText="Saving..."
                    disabled={validRowCount === 0}
                    className="bg-primary text-primary-foreground font-medium rounded-md py-2 px-4 hover:bg-indigo-500 transition-colors flex items-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    Save {validRowCount > 0 ? validRowCount : ''} {validRowCount === 1 ? 'Entry' : 'Entries'}
                  </SubmitButton>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Create Shortcut Modal (unchanged) ── */}
      {isShortcutOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl shadow-lg w-full max-w-md relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-4 border-b border-border bg-muted/30">
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <Zap className="w-5 h-5 text-primary" />
                Create Shortcut
              </h2>
              <button onClick={() => setIsShortcutOpen(false)} className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form action={async (formData) => {
              await createTemplate(formData)
              setIsShortcutOpen(false)
            }} className="p-5 space-y-4">
              <div>
                <label htmlFor="name" className="block text-sm font-medium text-foreground mb-1">Shortcut Name</label>
                <input type="text" id="name" name="name" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" placeholder="e.g. Netflix, Rent" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tpl_type" className="block text-sm font-medium text-foreground mb-1">Type</label>
                  <select id="tpl_type" name="type" value={shortcutType} onChange={(e) => setShortcutType(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="tpl_amount" className="block text-sm font-medium text-foreground mb-1">Amount</label>
                  <input type="number" step="0.01" id="tpl_amount" name="amount" required min="0.01" className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary" placeholder="0.00" />
                </div>
              </div>
              
              <div>
                <label htmlFor="tpl_account_id" className="block text-sm font-medium text-foreground mb-1">Account</label>
                <select id="tpl_account_id" name="account_id" required className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                  {accounts?.map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Category (Optional)</label>
                <CategorySelect categories={categories as any} transactionType={shortcutType} />
              </div>

              <div className="pt-2">
                <SubmitButton type="submit" pendingText="Saving..." className="w-full bg-secondary text-secondary-foreground font-medium rounded-md py-2 px-4 hover:bg-secondary/80 transition-colors flex items-center justify-center gap-2">
                  Save Shortcut
                </SubmitButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
