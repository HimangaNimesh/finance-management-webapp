'use client'

import { useState } from 'react'
import { AlertCircle, CheckCircle2, Landmark } from 'lucide-react'
import { SubmitButton } from '@/components/SubmitButton'
import { formatCurrency } from '@/utils/format'
import { updateExcludedTotalAccounts } from './actions'

type AccountOption = {
  id: string
  name: string
  type: string
  bank_name: string | null
  current_balance: number
  is_savings_account: boolean | null
}

type Props = {
  accounts: AccountOption[]
  initialExcludedIds: string[]
  currency: string
}

export function ExcludedAccountsForm({
  accounts,
  initialExcludedIds,
  currency,
}: Props) {
  const [excludedIds, setExcludedIds] = useState<string[]>(initialExcludedIds)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const excludedSet = new Set(excludedIds)
  const includedTotal = accounts.reduce(
    (sum, acc) => (excludedSet.has(acc.id) ? sum : sum + Number(acc.current_balance)),
    0
  )

  function toggleAccount(accountId: string) {
    setError(null)
    setSuccess(null)
    setExcludedIds((prev) =>
      prev.includes(accountId)
        ? prev.filter((id) => id !== accountId)
        : [...prev, accountId]
    )
  }

  async function action(formData: FormData) {
    setError(null)
    setSuccess(null)
    const result = await updateExcludedTotalAccounts(formData)
    if (result?.error) {
      setError(result.error)
    } else {
      const count = result?.count ?? excludedIds.length
      setSuccess(
        count === 0
          ? 'Saved! All accounts are included in your Dashboard Total Balance.'
          : `Saved! ${count} ${count === 1 ? 'account is' : 'accounts are'} excluded from your Dashboard Total Balance.`
      )
    }
  }

  if (accounts.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No accounts found in this workspace yet.
      </p>
    )
  }

  return (
    <form action={action} className="space-y-4">
      <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
        {accounts.map((account) => {
          const isExcluded = excludedSet.has(account.id)
          return (
            <label
              key={account.id}
              htmlFor={`exclude-account-${account.id}`}
              className="flex items-center justify-between gap-4 px-4 py-3 bg-background/40 hover:bg-muted/30 transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type="checkbox"
                  id={`exclude-account-${account.id}`}
                  name="excluded_account_ids"
                  value={account.id}
                  checked={isExcluded}
                  onChange={() => toggleAccount(account.id)}
                  className="h-4 w-4 rounded border-input text-primary focus:ring-primary shrink-0"
                />
                <div className="p-1.5 bg-primary/10 rounded-full text-primary shrink-0">
                  <Landmark className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground truncate">
                      {account.name}
                    </span>
                    {account.is_savings_account && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground shrink-0">
                        Savings
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground capitalize truncate">
                    {account.type}
                    {account.bank_name ? ` • ${account.bank_name}` : ''}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p
                  className={`text-sm font-semibold ${
                    isExcluded ? 'text-muted-foreground line-through' : 'text-foreground'
                  }`}
                >
                  {formatCurrency(Number(account.current_balance), currency)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {isExcluded ? 'Excluded' : 'Included'}
                </p>
              </div>
            </label>
          )
        })}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <p className="text-xs text-muted-foreground">
          Dashboard Total Balance preview:{' '}
          <span className="font-semibold text-foreground">
            {formatCurrency(includedTotal, currency)}
          </span>
        </p>

        <SubmitButton
          type="submit"
          pendingText="Saving..."
          className="w-full sm:w-auto bg-secondary text-secondary-foreground font-medium rounded-md py-2 px-4 hover:bg-secondary/80 transition-colors shrink-0"
        >
          Save Changes
        </SubmitButton>
      </div>

      {error && (
        <div className="text-sm text-destructive flex items-center gap-2 p-2.5 bg-destructive/10 rounded-md">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="text-sm text-success flex items-center gap-2 p-2.5 bg-success/10 rounded-md">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}
    </form>
  )
}

