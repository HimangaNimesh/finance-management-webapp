import { createClient } from '@/utils/supabase/server'
import { getActiveWorkspace } from '@/utils/workspace'
import { Utensils } from 'lucide-react'
import { MealCalendar } from './MealCalendar'

export default async function MealsPage() {
  const { workspaceId, workspaceName } = await getActiveWorkspace()
  const supabase = await createClient()

  const { data: meals } = await (supabase as any)
    .from('meal_plans')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('day_of_week')

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <Utensils className="w-8 h-8 text-primary" />
            Weekly Meal Planner
          </h1>
          <p className="text-muted-foreground mt-2">
            Plan your recurring weekly meals for {workspaceName}
          </p>
        </div>
      </div>

      <MealCalendar initialMeals={(meals as any) || []} />
    </div>
  )
}
