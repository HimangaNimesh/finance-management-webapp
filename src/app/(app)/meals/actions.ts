'use server'

import { createClient } from '@/utils/supabase/server'
import { getActiveWorkspace } from '@/utils/workspace'
import { revalidatePath } from 'next/cache'

export async function addOrUpdateMeal(formData: FormData) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const dayOfWeek = parseInt(formData.get('day_of_week') as string)
  const mealType = formData.get('meal_type') as string
  const name = formData.get('name') as string
  const notes = formData.get('notes') as string

  if (isNaN(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    return { error: 'Invalid day of week' }
  }

  if (!['breakfast', 'lunch', 'dinner'].includes(mealType)) {
    return { error: 'Invalid meal type' }
  }

  if (!name || name.trim() === '') {
    return { error: 'Meal name is required' }
  }

  // UPSERT the meal plan
  const { error } = await (supabase as any)
    .from('meal_plans')
    .upsert(
      { 
        workspace_id: workspaceId,
        day_of_week: dayOfWeek,
        meal_type: mealType,
        name: name,
        notes: notes || null
      },
      { onConflict: 'workspace_id, day_of_week, meal_type' }
    )

  if (error) {
    console.error('Error upserting meal:', error)
    return { error: 'Failed to save meal' }
  }

  revalidatePath('/meals')
  return { success: true }
}

export async function deleteMeal(dayOfWeek: number, mealType: string) {
  const { workspaceId } = await getActiveWorkspace()
  const supabase = await createClient()

  const { error } = await (supabase as any)
    .from('meal_plans')
    .delete()
    .eq('workspace_id', workspaceId)
    .eq('day_of_week', dayOfWeek)
    .eq('meal_type', mealType)

  if (error) {
    console.error('Error deleting meal:', error)
    return { error: 'Failed to delete meal' }
  }

  revalidatePath('/meals')
  return { success: true }
}
