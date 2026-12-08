'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'

export async function setAllocation(formData: FormData) {
  const supabase = await createClient()

  const budget_period_id = formData.get('budget_period_id') as string
  const category_id = formData.get('category_id') as string
  const allocated_amount = parseFloat(formData.get('allocated_amount') as string)

  // Let's do select first to avoid overwriting spent_amount incorrectly
  const { data: existing } = await supabase
    .from('budget_allocations')
    .select('id')
    .eq('budget_period_id', budget_period_id)
    .eq('category_id', category_id)
    .single()

  if (existing) {
    await supabase
      .from('budget_allocations')
      .update({ allocated_amount })
      .eq('id', existing.id)
  } else {
    // Calculate initial spent_amount from existing transactions in this category and its subcategories
    const { data: txs } = await supabase
      .from('transactions')
      .select('amount, category_id, category:categories(id, parent_category_id)')
      .eq('budget_period_id', budget_period_id)
      .eq('type', 'expense')

    let initialSpent = 0
    if (txs) {
      initialSpent = txs.reduce((sum, t) => {
        const isMatch = t.category_id === category_id || (t.category && t.category.parent_category_id === category_id)
        return isMatch ? sum + Number(t.amount) : sum
      }, 0)
    }

    await supabase
      .from('budget_allocations')
      .insert({ budget_period_id, category_id, allocated_amount, spent_amount: initialSpent })
  }

  revalidatePath('/budget')
}

export async function deleteAllocation(formData: FormData) {
  const supabase = await createClient()
  const id = formData.get('id') as string

  await supabase
    .from('budget_allocations')
    .delete()
    .eq('id', id)

  revalidatePath('/budget')
}
