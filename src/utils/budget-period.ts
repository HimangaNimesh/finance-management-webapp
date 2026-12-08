import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types_supabase'

export type BudgetPeriodRow = Database['public']['Tables']['budget_periods']['Row']

export function clampBudgetStartDay(day: number): number {
  if (!Number.isFinite(day)) return 1
  return Math.min(31, Math.max(1, Math.trunc(day)))
}

export function getTodayYmd(): string {
  return new Date().toISOString().split('T')[0]
}

export function parseYmd(ymd: string): { year: number; month: number; day: number } {
  const [year, month, day] = ymd.split('-').map(Number)
  return { year, month: month - 1, day }
}

export function daysInMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate()
}

export function formatYmd(year: number, monthIndex0: number, day: number): string {
  return new Date(Date.UTC(year, monthIndex0, day)).toISOString().split('T')[0]
}

export function addDaysYmd(ymd: string, deltaDays: number): string {
  const { year, month, day } = parseYmd(ymd)
  return new Date(Date.UTC(year, month, day + deltaDays)).toISOString().split('T')[0]
}

export function getNextMonth(year: number, monthIndex0: number): { year: number; month: number } {
  return monthIndex0 === 11
    ? { year: year + 1, month: 0 }
    : { year, month: monthIndex0 + 1 }
}

export function getPrevMonth(year: number, monthIndex0: number): { year: number; month: number } {
  return monthIndex0 === 0
    ? { year: year - 1, month: 11 }
    : { year, month: monthIndex0 - 1 }
}

export function getCycleStartForMonth(year: number, monthIndex0: number, startDay: number): string {
  const clamped = Math.min(clampBudgetStartDay(startDay), daysInMonth(year, monthIndex0))
  return formatYmd(year, monthIndex0, clamped)
}

export function getCycleForDate(
  dateYmd: string,
  startDay: number
): { start_date: string; end_date: string } {
  const safeDay = clampBudgetStartDay(startDay)
  const { year, month } = parseYmd(dateYmd)
  const thisMonthStart = getCycleStartForMonth(year, month, safeDay)

  if (dateYmd >= thisMonthStart) {
    const next = getNextMonth(year, month)
    const nextStart = getCycleStartForMonth(next.year, next.month, safeDay)
    return {
      start_date: thisMonthStart,
      end_date: addDaysYmd(nextStart, -1),
    }
  }

  const prev = getPrevMonth(year, month)
  return {
    start_date: getCycleStartForMonth(prev.year, prev.month, safeDay),
    end_date: addDaysYmd(thisMonthStart, -1),
  }
}

export function getFirstCycleStartAfter(afterYmd: string, startDay: number): string {
  const safeDay = clampBudgetStartDay(startDay)
  const { year, month } = parseYmd(afterYmd)
  const thisMonthStart = getCycleStartForMonth(year, month, safeDay)
  if (thisMonthStart > afterYmd) {
    return thisMonthStart
  }
  const next = getNextMonth(year, month)
  return getCycleStartForMonth(next.year, next.month, safeDay)
}

export function getNaturalEndDate(startYmd: string): string {
  const { year, month, day } = parseYmd(startYmd)
  const next = getNextMonth(year, month)
  const nextStart = getCycleStartForMonth(next.year, next.month, day)
  return addDaysYmd(nextStart, -1)
}

export function formatPeriodLabel(startYmd: string, endYmd: string): string {
  const startDateObj = new Date(startYmd + 'T12:00:00Z')
  const endDateObj = new Date(endYmd + 'T12:00:00Z')
  const startStr = startDateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
  const endStr = endDateObj.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return `${startStr} - ${endStr}`
}

export async function getWorkspaceBudgetStartDay(
  supabase: SupabaseClient<Database>,
  workspaceId: string,
  todayYmd: string = getTodayYmd()
): Promise<{ startDay: number; hasColumn: boolean }> {
  const { data, error } = await supabase
    .from('workspaces')
    .select('budget_start_day')
    .eq('id', workspaceId)
    .single()

  if (!error && data && typeof data.budget_start_day === 'number') {
    return {
      startDay: clampBudgetStartDay(data.budget_start_day),
      hasColumn: true,
    }
  }

  // Fallback if workspaces.budget_start_day isn't present in DB:
  // 1) If a future period is already scheduled, its start_date day is the configured start day.
  // 2) Otherwise infer from the next cycle start (end_date + 1 day), preserving 29-31 across short months.
  const { data: latestPeriod } = await supabase
    .from('budget_periods')
    .select('start_date, end_date')
    .eq('workspace_id', workspaceId)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!latestPeriod) {
    return { startDay: 1, hasColumn: !error }
  }

  if (latestPeriod.start_date > todayYmd) {
    return {
      startDay: clampBudgetStartDay(parseYmd(latestPeriod.start_date).day),
      hasColumn: !error,
    }
  }

  const nextStart = addDaysYmd(latestPeriod.end_date, 1)
  const nextParsed = parseYmd(nextStart)
  const startParsed = parseYmd(latestPeriod.start_date)

  const inferredDay =
    nextParsed.day === daysInMonth(nextParsed.year, nextParsed.month) &&
    startParsed.day > nextParsed.day
      ? startParsed.day
      : nextParsed.day

  return {
    startDay: clampBudgetStartDay(inferredDay),
    hasColumn: !error,
  }
}

async function linkUnassignedTransactionsToPeriod(
  supabase: SupabaseClient<Database>,
  workspaceId: string,
  period: { id: string; start_date: string; end_date: string }
) {
  await supabase
    .from('transactions')
    .update({ budget_period_id: period.id })
    .eq('workspace_id', workspaceId)
    .is('budget_period_id', null)
    .neq('type', 'transfer')
    .gte('transaction_date', period.start_date)
    .lte('transaction_date', period.end_date)
}

export async function ensureActiveBudgetPeriod(
  supabase: SupabaseClient<Database>,
  workspaceId: string,
  todayYmd: string = getTodayYmd()
): Promise<BudgetPeriodRow | null> {
  // 1. Check current active period
  const { data: activePeriod } = await supabase
    .from('budget_periods')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('is_active', true)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  // Fast path: active period still covers today (or starts in the future)
  if (activePeriod && activePeriod.end_date >= todayYmd) {
    return activePeriod
  }

  // 2. Check if an existing (inactive) period already covers today
  const { data: coveringPeriod } = await supabase
    .from('budget_periods')
    .select('*')
    .eq('workspace_id', workspaceId)
    .lte('start_date', todayYmd)
    .gte('end_date', todayYmd)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (coveringPeriod) {
    await supabase
      .from('budget_periods')
      .update({ is_active: false })
      .eq('workspace_id', workspaceId)
      .neq('id', coveringPeriod.id)

    const { data: activated } = await supabase
      .from('budget_periods')
      .update({ is_active: true })
      .eq('id', coveringPeriod.id)
      .select('*')
      .single()

    const period = activated || { ...coveringPeriod, is_active: true }
    await linkUnassignedTransactionsToPeriod(supabase, workspaceId, period)
    return period
  }

  // 3. Calculate the new cycle for today based on workspace budget_start_day
  const { startDay } = await getWorkspaceBudgetStartDay(supabase, workspaceId)
  let { start_date, end_date } = getCycleForDate(todayYmd, startDay)

  // Avoid overlapping the most recent period that ended on or before today
  const { data: latestPrior } = await supabase
    .from('budget_periods')
    .select('end_date')
    .eq('workspace_id', workspaceId)
    .lte('start_date', todayYmd)
    .order('end_date', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (latestPrior && latestPrior.end_date >= start_date) {
    start_date = addDaysYmd(latestPrior.end_date, 1)
    if (end_date < start_date) {
      const nextStart = getFirstCycleStartAfter(start_date, startDay)
      end_date = addDaysYmd(nextStart, -1)
    }
  }

  // Avoid overlapping any future period if one exists
  const { data: nextFuture } = await supabase
    .from('budget_periods')
    .select('start_date')
    .eq('workspace_id', workspaceId)
    .gt('start_date', todayYmd)
    .order('start_date', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (nextFuture && nextFuture.start_date <= end_date) {
    end_date = addDaysYmd(nextFuture.start_date, -1)
  }

  if (end_date < start_date) {
    return activePeriod || null
  }

  const label = formatPeriodLabel(start_date, end_date)

  // Deactivate previous active periods
  await supabase
    .from('budget_periods')
    .update({ is_active: false })
    .eq('workspace_id', workspaceId)
    .eq('is_active', true)

  const { data: created, error } = await supabase
    .from('budget_periods')
    .insert({
      workspace_id: workspaceId,
      start_date,
      end_date,
      label,
      is_active: true,
    })
    .select('*')
    .single()

  if (error || !created) {
    // Gracefully handle RLS or concurrent creation by re-fetching covering period
    const { data: fallback } = await supabase
      .from('budget_periods')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('is_active', true)
      .order('start_date', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('Failed to auto-create budget period:', error.message)
    }
    return fallback || activePeriod || null
  }

  await linkUnassignedTransactionsToPeriod(supabase, workspaceId, created)
  return created
}
