import { createClient } from '@/utils/supabase/server'
import { getActiveWorkspace } from '@/utils/workspace'
import { ensureActiveBudgetPeriod, getTodayYmd } from '@/utils/budget-period'
import { StatsChart } from './StatsChart'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { PieChart } from 'lucide-react'
import { PeriodSelector } from './PeriodSelector'
import { formatDate } from '@/utils/format'

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>

export default async function StatsPage(props: { searchParams: SearchParams }) {
  const searchParams = await props.searchParams;
  const { workspaceId, currency } = await getActiveWorkspace()
  const supabase = await createClient()
  
  const periodIdParam = searchParams.periodId as string | undefined
  const categoryIdParam = searchParams.categoryId as string | undefined

  // Ensure active budget period exists for the current cycle
  const today = getTodayYmd()
  await ensureActiveBudgetPeriod(supabase, workspaceId, today)

  // Fetch all budget periods up to today for the selector
  const { data: periods } = await supabase
    .from('budget_periods')
    .select('*')
    .eq('workspace_id', workspaceId)
    .lte('start_date', today)
    .order('start_date', { ascending: false })

  if (!periods || periods.length === 0) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Statistics</h1>
          <p className="text-muted-foreground mt-2">Visualize your spending patterns over time.</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-8 max-w-xl mx-auto shadow-sm text-center">
          <PieChart className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <h2 className="text-xl font-bold text-foreground">No Budget Periods Found</h2>
          <p className="text-muted-foreground mt-2 mb-6">You need to start a budget period to view statistics.</p>
          <Link href="/settings" className="bg-primary text-primary-foreground font-medium rounded-md py-2 px-4 hover:bg-primary/90 transition-colors inline-block">
            Go to Settings
          </Link>
        </div>
      </div>
    )
  }

  // Determine current period
  let currentPeriod = periods.find(p => p.id === periodIdParam)
  if (!currentPeriod) {
    currentPeriod = periods.find(p => p.is_active) || periods[0]
  }

  // Fetch transactions for this period
  const { data: transactions } = await supabase
    .from('transactions')
    .select('id, amount, type, category_id, note, transaction_date, account:accounts!transactions_account_id_fkey(name)')
    .eq('workspace_id', workspaceId)
    .eq('budget_period_id', currentPeriod.id)

  // Aggregate data
  const expenseMap = new Map<string, number>()
  const incomeMap = new Map<string, number>()

  // Fetch categories to resolve main categories
  const { data: categories } = await supabase
    .from('categories')
    .select('id, name, parent_category_id')
    .eq('workspace_id', workspaceId)
    
  const categoriesById = new Map(categories?.map(c => [c.id, c]))

  // Filter transactions if a category is selected
  const isCategoryMatch = (txCategoryId: string | null) => {
    if (!txCategoryId || !categoryIdParam) return false;
    if (txCategoryId === categoryIdParam) return true;
    const cat = categoriesById.get(txCategoryId);
    return cat?.parent_category_id === categoryIdParam;
  }

  const activeTransactions = categoryIdParam 
    ? transactions?.filter(tx => isCategoryMatch(tx.category_id)) || []
    : transactions || [];

  activeTransactions.forEach(tx => {
    const amount = Number(tx.amount)
    
    // Resolve category name based on drill-down state
    let catName = 'Uncategorized'
    const category = tx.category_id ? categoriesById.get(tx.category_id) : null
    
    if (category) {
      if (categoryIdParam) {
        // In drill-down view, show the specific sub-category name
        catName = category.name;
      } else {
        // In main view, roll up to parent category
        if (category.parent_category_id) {
          catName = categoriesById.get(category.parent_category_id)?.name || category.name
        } else {
          catName = category.name
        }
      }
    }

    if (tx.type === 'expense') {
      expenseMap.set(catName, (expenseMap.get(catName) || 0) + amount)
    } else if (tx.type === 'income') {
      incomeMap.set(catName, (incomeMap.get(catName) || 0) + amount)
    }
  })

  // Format data into an array of { id, name, value, color }
  const formatData = (map: Map<string, number>) => {
    return Array.from(map.entries())
      .map(([name, value], index) => {
        // Find category ID for the drill-down URL
        // If we are in drill-down mode, we don't strictly need it, but it's good to have
        const categoryId = Array.from(categoriesById.values()).find(c => c.name === name)?.id;
        
        return {
          id: categoryId,
          name,
          value,
          color: COLORS[index % COLORS.length]
        }
      })
      .sort((a, b) => b.value - a.value) // Sort by largest value
  }

  const COLORS = [
    '#0ea5e9', '#8b5cf6', '#f43f5e', '#f59e0b', '#10b981', 
    '#ec4899', '#6366f1', '#14b8a6', '#f97316', '#84cc16'
  ]



  const expenseData = formatData(expenseMap)
  const incomeData = formatData(incomeMap)

  const totalExpense = expenseData.reduce((sum, item) => sum + item.value, 0)
  const totalIncome = incomeData.reduce((sum, item) => sum + item.value, 0)

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Statistics</h1>
          <p className="text-muted-foreground mt-2">Visualize your spending patterns over time.</p>
        </div>
        
        {/* Period Selector */}
        <PeriodSelector periods={periods} currentPeriodId={currentPeriod.id} />
      </div>

      {transactions?.length === 0 && (
        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-600 rounded-lg p-4 flex items-center gap-3">
          <p className="text-sm font-medium">No transactions found for this period. The charts below might be empty.</p>
        </div>
      )}

      <StatsChart 
        expenseData={expenseData}
        incomeData={incomeData}
        totalExpense={totalExpense}
        totalIncome={totalIncome}
        currency={currency}
        selectedCategoryId={categoryIdParam}
        selectedCategoryName={categoryIdParam ? categoriesById.get(categoryIdParam)?.name : undefined}
        categoryTransactions={categoryIdParam ? activeTransactions : undefined}
      />
    </div>
  )
}
