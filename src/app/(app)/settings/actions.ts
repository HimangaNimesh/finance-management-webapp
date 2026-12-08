'use server'

import { createClient } from '@/utils/supabase/server'
import { getActiveWorkspace } from '@/utils/workspace'
import { revalidatePath } from 'next/cache'
import {
  addDaysYmd,
  ensureActiveBudgetPeriod,
  formatPeriodLabel,
  getCycleForDate,
  getFirstCycleStartAfter,
  getNaturalEndDate,
  getTodayYmd,
} from '@/utils/budget-period'

export async function inviteMember(formData: FormData) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const email = formData.get('email') as string

  const { error } = await supabase.rpc('invite_user_by_email', {
    invite_email: email,
    ws_id: workspaceId
  })

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/settings')
}

export async function removeMember(userId: string) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const { error } = await supabase
    .from('workspace_members')
    .delete()
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .eq('role', 'member') // prevent removing owner this way

  if (error) {
    throw new Error('Failed to remove member: ' + error.message)
  }

  revalidatePath('/settings')
}

export async function updateCurrency(formData: FormData) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const currency = formData.get('currency') as string

  const { error } = await supabase
    .from('workspaces')
    .update({ currency })
    .eq('id', workspaceId)

  if (error) {
    throw new Error('Failed to update currency: ' + error.message)
  }

  revalidatePath('/', 'layout')
}

export async function updateProfileName(formData: FormData) {
  const supabase = await createClient()
  const full_name = formData.get('full_name') as string

  const { error } = await supabase.auth.updateUser({
    data: { full_name }
  })

  if (error) {
    throw new Error('Failed to update name: ' + error.message)
  }

  revalidatePath('/settings')
}

export async function renameWorkspace(formData: FormData) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const name = formData.get('name') as string

  const { error } = await supabase
    .from('workspaces')
    .update({ name })
    .eq('id', workspaceId)

  if (error) {
    throw new Error('Failed to rename workspace: ' + error.message)
  }

  revalidatePath('/', 'layout')
}

export async function updateTransferFee(formData: FormData) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const fee = formData.get('transfer_fee_amount') as string
  const transfer_fee_amount = fee ? parseFloat(fee) : 0

  const { error } = await supabase
    .from('workspaces')
    .update({ transfer_fee_amount })
    .eq('id', workspaceId)

  if (error) {
    throw new Error('Failed to update transfer fee: ' + error.message)
  }

  revalidatePath('/settings')
}

export async function updateAtmFee(formData: FormData) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const fee = formData.get('atm_fee_amount') as string
  const atm_fee_amount = fee ? parseFloat(fee) : 0

  const { error } = await supabase
    .from('workspaces')
    .update({ atm_fee_amount })
    .eq('id', workspaceId)

  if (error) {
    throw new Error('Failed to update ATM fee: ' + error.message)
  }

  revalidatePath('/settings')
}

export async function updateBudgetStartDay(formData: FormData) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Unauthorized' }
  }

  const { data: membership } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (membership?.role !== 'owner') {
    return { error: 'Only workspace owners can update the budget starting date.' }
  }

  const rawDay = formData.get('budget_start_day') as string
  const parsedDay = Number(rawDay)
  if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
    return { error: 'Please select a valid day of the month (1-31).' }
  }

  const today = getTodayYmd()

  // Persist to workspaces.budget_start_day when available; otherwise fall back to budget_periods.
  const { error: wsError } = await supabase
    .from('workspaces')
    .update({ budget_start_day: parsedDay })
    .eq('id', workspaceId)

  if (wsError && !wsError.message.includes('budget_start_day')) {
    return { error: 'Failed to update budget starting date: ' + wsError.message }
  }

  // Clean up any empty unstarted future periods from a prior setting change
  const { data: futurePeriods } = await supabase
    .from('budget_periods')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('is_active', false)
    .gt('start_date', today)

  if (futurePeriods && futurePeriods.length > 0) {
    for (const fp of futurePeriods) {
      const [{ count: allocCount }, { count: txCount }] = await Promise.all([
        supabase
          .from('budget_allocations')
          .select('id', { count: 'exact', head: true })
          .eq('budget_period_id', fp.id),
        supabase
          .from('transactions')
          .select('id', { count: 'exact', head: true })
          .eq('budget_period_id', fp.id),
      ])

      if ((allocCount ?? 0) === 0 && (txCount ?? 0) === 0) {
        await supabase.from('budget_periods').delete().eq('id', fp.id)
      }
    }
  }

  const activePeriod = await ensureActiveBudgetPeriod(supabase, workspaceId, today)

  if (activePeriod && activePeriod.start_date <= today) {
    const nextCycleStart = getFirstCycleStartAfter(today, parsedDay)
    const endBeforeNextCycle = addDaysYmd(nextCycleStart, -1)
    const naturalEnd = getNaturalEndDate(activePeriod.start_date)

    let targetEndDate =
      endBeforeNextCycle < naturalEnd ? endBeforeNextCycle : naturalEnd

    const { data: nextFuture } = await supabase
      .from('budget_periods')
      .select('start_date')
      .eq('workspace_id', workspaceId)
      .gt('start_date', activePeriod.start_date)
      .neq('id', activePeriod.id)
      .order('start_date', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (nextFuture && nextFuture.start_date <= targetEndDate) {
      targetEndDate = addDaysYmd(nextFuture.start_date, -1)
    }

    let finalActiveEndDate = activePeriod.end_date

    if (
      targetEndDate >= today &&
      targetEndDate >= activePeriod.start_date &&
      targetEndDate !== activePeriod.end_date
    ) {
      const updatedLabel = formatPeriodLabel(activePeriod.start_date, targetEndDate)
      const { error: updatePeriodError } = await supabase
        .from('budget_periods')
        .update({
          end_date: targetEndDate,
          label: updatedLabel,
        })
        .eq('id', activePeriod.id)

      if (!updatePeriodError) {
        finalActiveEndDate = targetEndDate
        if (targetEndDate < activePeriod.end_date) {
          await supabase
            .from('transactions')
            .update({ budget_period_id: null })
            .eq('workspace_id', workspaceId)
            .eq('budget_period_id', activePeriod.id)
            .gt('transaction_date', targetEndDate)
        } else {
          await supabase
            .from('transactions')
            .update({ budget_period_id: activePeriod.id })
            .eq('workspace_id', workspaceId)
            .is('budget_period_id', null)
            .neq('type', 'transfer')
            .gte('transaction_date', activePeriod.start_date)
            .lte('transaction_date', targetEndDate)
        }
      }
    }

    // If workspaces.budget_start_day isn't in DB and the current period ends before the
    // chosen cycle start day (or target day is 29-31 in a shorter month), schedule the next
    // cycle row so future rollovers know the exact target day.
    if (wsError && finalActiveEndDate < endBeforeNextCycle && !nextFuture) {
      const nextCycle = getCycleForDate(nextCycleStart, parsedDay)
      await supabase.from('budget_periods').insert({
        workspace_id: workspaceId,
        start_date: nextCycle.start_date,
        end_date: nextCycle.end_date,
        label: formatPeriodLabel(nextCycle.start_date, nextCycle.end_date),
        is_active: false,
      })
    }
  }

  revalidatePath('/settings')
  revalidatePath('/budget')
  revalidatePath('/dashboard')
  revalidatePath('/stats')

  return { success: true, startDay: parsedDay }
}

export async function updateExcludedTotalAccounts(formData: FormData) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Unauthorized' }
  }

  const excludedIds = formData
    .getAll('excluded_account_ids')
    .filter((v): v is string => typeof v === 'string' && v.length > 0)

  const existingMap =
    (user.user_metadata?.excluded_total_accounts as Record<string, string[]> | undefined) || {}

  const { error } = await supabase.auth.updateUser({
    data: {
      excluded_total_accounts: {
        ...existingMap,
        [workspaceId]: excludedIds,
      },
    },
  })

  if (error) {
    return { error: 'Failed to update excluded accounts: ' + error.message }
  }

  revalidatePath('/settings')
  revalidatePath('/dashboard')

  return { success: true, count: excludedIds.length }
}
