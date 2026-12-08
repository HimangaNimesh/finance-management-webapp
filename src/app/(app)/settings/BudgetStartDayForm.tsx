'use client'

import { useState } from 'react'
import { AlertCircle, Calendar, CheckCircle2 } from 'lucide-react'
import { SubmitButton } from '@/components/SubmitButton'
import { updateBudgetStartDay } from './actions'

function formatOrdinal(day: number): string {
  const mod100 = day % 100
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`
  switch (day % 10) {
    case 1:
      return `${day}st`
    case 2:
      return `${day}nd`
    case 3:
      return `${day}rd`
    default:
      return `${day}th`
  }
}

type Props = {
  defaultDay: number
  isOwner: boolean
  activePeriodLabel?: string | null
}

export function BudgetStartDayForm({
  defaultDay,
  isOwner,
  activePeriodLabel,
}: Props) {
  const [selectedDay, setSelectedDay] = useState(defaultDay)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function action(formData: FormData) {
    setError(null)
    setSuccess(null)
    const result = await updateBudgetStartDay(formData)
    if (result?.error) {
      setError(result.error)
    } else {
      const savedDay = result?.startDay ?? selectedDay
      setSuccess(
        `Saved! Future monthly budget periods will automatically start on the ${formatOrdinal(savedDay)}.`
      )
    }
  }

  return (
    <form action={action} className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
        <div className="flex-1 w-full sm:max-w-xs">
          <label
            htmlFor="budget_start_day"
            className="block text-sm font-medium text-foreground mb-1"
          >
            Starting Day
          </label>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-full text-primary shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <select
              id="budget_start_day"
              name="budget_start_day"
              value={selectedDay}
              onChange={(e) => setSelectedDay(Number(e.target.value))}
              disabled={!isOwner}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-muted-foreground mt-2 ml-12">
            Every month&apos;s budget will automatically start on the {formatOrdinal(selectedDay)}
            {selectedDay > 28 ? ' (or last day of shorter months)' : ''}.
          </p>
          {activePeriodLabel && (
            <p className="text-xs text-muted-foreground mt-1 ml-12">
              Current period: <span className="font-medium text-foreground">{activePeriodLabel}</span>
            </p>
          )}
        </div>
        {isOwner && (
          <SubmitButton
            type="submit"
            pendingText="Saving..."
            className="w-full sm:w-auto bg-secondary text-secondary-foreground font-medium rounded-md py-2 px-4 hover:bg-secondary/80 transition-colors shrink-0"
          >
            Save Changes
          </SubmitButton>
        )}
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
