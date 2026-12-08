'use server'

import { createClient } from '@/utils/supabase/server'
import { getActiveWorkspace } from '@/utils/workspace'
import { ensureActiveBudgetPeriod } from '@/utils/budget-period'
import { revalidatePath } from 'next/cache'

export async function addTransaction(formData: FormData) {
  const { workspaceId, transferFeeAmount, atmFeeAmount } = await getActiveWorkspace()
  const supabase = await createClient()

  const type = formData.get('type') as string
  const account_id = formData.get('account_id') as string
  const to_account_id = formData.get('to_account_id') as string || null
  const category_id = formData.get('category_id') as string || null
  const amount = parseFloat(formData.get('amount') as string)
  const transaction_date = formData.get('transaction_date') as string
  const note = formData.get('note') as string
  const apply_atm_fee = formData.get('apply_atm_fee') === 'true'

  // Find active budget period if applicable (only for income/expense)
  let budget_period_id = null
  if (type !== 'transfer') {
    await ensureActiveBudgetPeriod(supabase, workspaceId)
    const { data: matchingPeriod } = await supabase
      .from('budget_periods')
      .select('id')
      .eq('workspace_id', workspaceId)
      .lte('start_date', transaction_date)
      .gte('end_date', transaction_date)
      .limit(1)
      .maybeSingle()
    if (matchingPeriod) {
      budget_period_id = matchingPeriod.id
    }
  }

  const { data: tx, error } = await supabase.from('transactions').insert({
    workspace_id: workspaceId,
    account_id,
    to_account_id,
    category_id,
    budget_period_id,
    type,
    amount,
    transaction_date,
    note,
    has_atm_fee: type === 'transfer' ? apply_atm_fee : false,
    created_by: (await supabase.auth.getUser()).data.user?.id
  }).select('id').single()

  if (error) {
    throw new Error('Failed to create transaction: ' + error.message)
  }

  // Handle transfer fee logic
  if (type === 'transfer' && to_account_id && transferFeeAmount > 0) {
    // Get account names to check exemption rule
    const { data: accounts } = await supabase
      .from('accounts')
      .select('id, name, bank_name, type')
      .in('id', [account_id, to_account_id])
    
    const fromAccount = accounts?.find(a => a.id === account_id)
    const toAccount = accounts?.find(a => a.id === to_account_id)

    const isSameBank = !!fromAccount?.bank_name && !!toAccount?.bank_name && fromAccount.bank_name === toAccount.bank_name
    const isNotBankTransfer = fromAccount?.type !== 'bank' || toAccount?.type !== 'bank'

    const isExempt = isSameBank || isNotBankTransfer

    if (!isExempt) {
      const { error: feeError } = await supabase.from('transactions').insert({
        workspace_id: workspaceId,
        account_id,
        type: 'expense',
        amount: transferFeeAmount,
        transaction_date,
        note: 'Bank Transfer Fee',
        linked_transaction_id: tx.id,
        created_by: (await supabase.auth.getUser()).data.user?.id
      })
      if (feeError) {
        console.error('Failed to create transfer fee:', feeError)
      }
    }

    if (apply_atm_fee && atmFeeAmount > 0) {
      const { error: atmFeeError } = await supabase.from('transactions').insert({
        workspace_id: workspaceId,
        account_id,
        type: 'expense',
        amount: atmFeeAmount,
        transaction_date,
        note: 'ATM Fee',
        linked_transaction_id: tx.id,
        created_by: (await supabase.auth.getUser()).data.user?.id
      })
      if (atmFeeError) {
        console.error('Failed to create ATM fee:', atmFeeError)
      }
    }
  }

  revalidatePath('/transactions')
  revalidatePath('/dashboard')
  revalidatePath('/budget')
  revalidatePath('/accounts')
}

export async function deleteTransaction(transactionId: string) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', transactionId)
    .eq('workspace_id', workspaceId)

  if (error) {
    throw new Error('Failed to delete transaction: ' + error.message)
  }

  revalidatePath('/transactions')
  revalidatePath('/dashboard')
  revalidatePath('/budget')
  revalidatePath('/accounts')
}

export async function editTransaction(formData: FormData) {
  const { workspaceId, transferFeeAmount, atmFeeAmount } = await getActiveWorkspace()
  const supabase = await createClient()

  const id = formData.get('id') as string
  const type = formData.get('type') as string
  const account_id = formData.get('account_id') as string
  const to_account_id = formData.get('to_account_id') as string || null
  const category_id = formData.get('category_id') as string || null
  const amount = parseFloat(formData.get('amount') as string)
  const transaction_date = formData.get('transaction_date') as string
  const note = formData.get('note') as string
  const apply_atm_fee = formData.get('apply_atm_fee') === 'true'

  // Fetch active budget period if applicable
  let budget_period_id = null
  if (type !== 'transfer') {
    await ensureActiveBudgetPeriod(supabase, workspaceId)
    const { data: matchingPeriod } = await supabase
      .from('budget_periods')
      .select('id')
      .eq('workspace_id', workspaceId)
      .lte('start_date', transaction_date)
      .gte('end_date', transaction_date)
      .limit(1)
      .maybeSingle()
    if (matchingPeriod) {
      budget_period_id = matchingPeriod.id
    }
  }

  const { error } = await supabase
    .from('transactions')
    .update({
      account_id,
      to_account_id,
      category_id,
      budget_period_id,
      type,
      amount,
      transaction_date,
      note,
      has_atm_fee: type === 'transfer' ? apply_atm_fee : false,
    })
    .eq('id', id)
    .eq('workspace_id', workspaceId)

  if (error) {
    throw new Error('Failed to update transaction: ' + error.message)
  }

  // Handle transfer fee logic for edits
  if (type === 'transfer' && to_account_id) {
    const { data: accounts } = await supabase
      .from('accounts')
      .select('id, name, bank_name, type')
      .in('id', [account_id, to_account_id])
    
    const fromAccount = accounts?.find(a => a.id === account_id)
    const toAccount = accounts?.find(a => a.id === to_account_id)
    
    const isSameBank = !!fromAccount?.bank_name && !!toAccount?.bank_name && fromAccount.bank_name === toAccount.bank_name
    const isNotBankTransfer = fromAccount?.type !== 'bank' || toAccount?.type !== 'bank'

    const isExempt = isSameBank || isNotBankTransfer

    // Check if a linked fee transaction already exists
    const { data: existingFee } = await supabase
      .from('transactions')
      .select('id')
      .eq('linked_transaction_id', id)
      .eq('note', 'Bank Transfer Fee')
      .maybeSingle()

    if (isExempt || transferFeeAmount <= 0) {
      if (existingFee) {
        await supabase.from('transactions').delete().eq('id', existingFee.id)
      }
    } else {
      if (existingFee) {
        await supabase.from('transactions').update({
          account_id,
          amount: transferFeeAmount,
          transaction_date
        }).eq('id', existingFee.id)
      } else {
        await supabase.from('transactions').insert({
          workspace_id: workspaceId,
          account_id,
          type: 'expense',
          amount: transferFeeAmount,
          transaction_date,
          note: 'Bank Transfer Fee',
          linked_transaction_id: id,
          created_by: (await supabase.auth.getUser()).data.user?.id
        })
      }
    }

    // Handle ATM Fee logic for edits
    const { data: existingAtmFee } = await supabase
      .from('transactions')
      .select('id')
      .eq('linked_transaction_id', id)
      .eq('note', 'ATM Fee')
      .maybeSingle()

    if (apply_atm_fee && atmFeeAmount > 0) {
      if (existingAtmFee) {
        await supabase.from('transactions').update({
          account_id,
          amount: atmFeeAmount,
          transaction_date
        }).eq('id', existingAtmFee.id)
      } else {
        await supabase.from('transactions').insert({
          workspace_id: workspaceId,
          account_id,
          type: 'expense',
          amount: atmFeeAmount,
          transaction_date,
          note: 'ATM Fee',
          linked_transaction_id: id,
          created_by: (await supabase.auth.getUser()).data.user?.id
        })
      }
    } else {
      if (existingAtmFee) {
        await supabase.from('transactions').delete().eq('id', existingAtmFee.id)
      }
    }
  }

  revalidatePath('/transactions')
  revalidatePath('/dashboard')
  revalidatePath('/budget')
  revalidatePath('/accounts')
}

export async function getMoreTransactions(offset: number, accountId?: string) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  let query = supabase
    .from('transactions')
    .select('*, account:accounts!transactions_account_id_fkey(name), to_account:accounts!transactions_to_account_id_fkey(name), category:categories(name)')
    .eq('workspace_id', workspaceId)
    
  if (accountId) {
    query = query.or(`account_id.eq.${accountId},to_account_id.eq.${accountId}`)
  }

  const { data: transactions, error } = await query
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(offset, offset + 49)

  if (error) {
    console.error('Failed to fetch more transactions:', error)
    return []
  }

  return transactions || []
}

export async function addBulkTransactions(formData: FormData) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const type = formData.get('type') as string
  const account_id = formData.get('account_id') as string
  const transaction_date = formData.get('transaction_date') as string
  const rowsJson = formData.get('rows') as string

  type RowData = { id: number; category_id: string; amount: string; note: string }
  const rows: RowData[] = JSON.parse(rowsJson || '[]')

  // Skip rows with no amount
  const validRows = rows.filter(r => parseFloat(r.amount) > 0)
  if (validRows.length === 0) return

  // Look up budget period once (all rows share the same date)
  await ensureActiveBudgetPeriod(supabase, workspaceId)
  let budget_period_id = null
  const { data: matchingPeriod } = await supabase
    .from('budget_periods')
    .select('id')
    .eq('workspace_id', workspaceId)
    .lte('start_date', transaction_date)
    .gte('end_date', transaction_date)
    .limit(1)
    .maybeSingle()
  if (matchingPeriod) budget_period_id = matchingPeriod.id

  const userId = (await supabase.auth.getUser()).data.user?.id

  const insertData = validRows.map(row => ({
    workspace_id: workspaceId,
    account_id,
    type,
    amount: parseFloat(row.amount),
    transaction_date,
    category_id: row.category_id || null,
    budget_period_id,
    note: row.note || null,
    has_atm_fee: false,
    created_by: userId,
  }))

  const { error } = await supabase.from('transactions').insert(insertData)
  if (error) throw new Error('Failed to create bulk transactions: ' + error.message)

  revalidatePath('/transactions')
  revalidatePath('/dashboard')
  revalidatePath('/budget')
  revalidatePath('/accounts')
}

