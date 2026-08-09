'use client'

import { useState, useMemo } from 'react'
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { formatDate } from '@/utils/format'

type ChartData = {
  id?: string
  name: string
  value: number
  color: string
}

const COLORS = [
  '#0ea5e9', '#8b5cf6', '#f43f5e', '#f59e0b', '#10b981', 
  '#ec4899', '#6366f1', '#14b8a6', '#f97316', '#84cc16'
]

export function StatsChart({ 
  expenseData, 
  incomeData,
  totalExpense,
  totalIncome,
  currency,
  selectedCategoryId,
  selectedCategoryName,
  categoryTransactions,
}: { 
  expenseData: ChartData[]
  incomeData: ChartData[]
  totalExpense: number
  totalIncome: number
  currency: string
  selectedCategoryId?: string
  selectedCategoryName?: string
  categoryTransactions?: any[]
}) {
  const [view, setView] = useState<'expense' | 'income'>('expense')
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<string | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const currentData = view === 'expense' ? expenseData : incomeData
  const total = currentData.reduce((sum, item) => sum + item.value, 0)

  // Format currency for tooltip
  const formatTooltip = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(value)
  }


  const formatTotal = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(value)
  }

  // Pre-calculate label offsets to prevent overlap
  const labelOffsets = useMemo(() => {
    let startAngle = 0; // Recharts Pie default startAngle is 0 (3 o'clock)
    
    // Calculate expected midAngle and natural Y for each slice
    const items = currentData.map((d, i) => {
      const angle = (d.value / total) * 360;
      const midAngle = startAngle + angle / 2;
      startAngle += angle;
      
      const isLeft = Math.cos(-midAngle * Math.PI / 180) < 0;
      const naturalY = 82.5 * 1.15 * Math.sin(-midAngle * Math.PI / 180);
      
      return { index: i, midAngle, isLeft, naturalY, resolvedY: naturalY, yOffset: 0 };
    });
    
    const lefts = items.filter(d => d.isLeft);
    const rights = items.filter(d => !d.isLeft);
    
    // Sort from top to bottom (Y increases downwards in SVG)
    lefts.sort((a, b) => a.naturalY - b.naturalY);
    rights.sort((a, b) => a.naturalY - b.naturalY);
    
    const resolveCollisions = (arr: typeof items) => {
      if (arr.length === 0) return;
      const MIN_SPACING = 26;
      
      let currentY = arr[0].naturalY;
      arr[0].resolvedY = currentY;
      
      for (let i = 1; i < arr.length; i++) {
        let natY = arr[i].naturalY;
        if (natY < currentY + MIN_SPACING) {
          natY = currentY + MIN_SPACING;
        }
        arr[i].resolvedY = natY;
        currentY = natY;
      }
      
      // Center the block vertically if it got pushed down too far
      const natCenter = (arr[0].naturalY + arr[arr.length - 1].naturalY) / 2;
      const resCenter = (arr[0].resolvedY + arr[arr.length - 1].resolvedY) / 2;
      const shift = natCenter - resCenter;
      
      arr.forEach(d => {
        d.resolvedY += shift;
        d.yOffset = d.resolvedY - d.naturalY;
      });
    };
    
    resolveCollisions(lefts);
    resolveCollisions(rights);
    
    const offsets: Record<number, number> = {};
    items.forEach(d => {
      offsets[d.index] = d.yOffset;
    });
    
    return offsets;
  }, [currentData, total]);

  const renderCustomizedLabel = (props: any) => {
    const { cx, cy, midAngle, outerRadius, percent, name, index } = props;
    const RADIAN = Math.PI / 180;
    
    const isLeft = Math.cos(-midAngle * RADIAN) < 0;
    const yOffset = labelOffsets[index] || 0;
    
    const finalY = cy + (outerRadius * 1.15) * Math.sin(-midAngle * RADIAN) + yOffset;
    const finalX = cx + (outerRadius * 1.35) * (isLeft ? -1 : 1);
    
    const textAnchor = isLeft ? 'end' : 'start';
    
    return (
      <g>
        <text 
          x={finalX + (isLeft ? -5 : 5)} 
          y={finalY - 7} 
          fill="var(--foreground)" 
          textAnchor={textAnchor} 
          dominantBaseline="central"
          className="text-[11px] font-semibold"
        >
          {name.length > 15 ? name.substring(0, 15) + '...' : name}
        </text>
        <text 
          x={finalX + (isLeft ? -5 : 5)} 
          y={finalY + 7} 
          fill="var(--foreground)" 
          textAnchor={textAnchor} 
          dominantBaseline="central"
          className="text-[11px] opacity-80"
        >
          {`${(percent * 100).toFixed(1)} %`}
        </text>
      </g>
    );
  };

  const renderCustomizedLabelLine = (props: any) => {
    const { cx, cy, midAngle, outerRadius, percent, index } = props;
    const RADIAN = Math.PI / 180;
    
    const sx = cx + outerRadius * Math.cos(-midAngle * RADIAN);
    const sy = cy + outerRadius * Math.sin(-midAngle * RADIAN);
    
    const isLeft = Math.cos(-midAngle * RADIAN) < 0;
    const yOffset = labelOffsets[index] || 0;
    
    const finalY = cy + (outerRadius * 1.15) * Math.sin(-midAngle * RADIAN) + yOffset;
    const finalX = cx + (outerRadius * 1.35) * (isLeft ? -1 : 1);
    
    // Control point for smooth bezier curve
    const cx1 = cx + (outerRadius * 1.1) * Math.cos(-midAngle * RADIAN);
    const cy1 = finalY;

    return (
      <path 
        d={`M${sx},${sy} Q${cx1},${cy1} ${finalX},${finalY}`}
        fill="none"
        stroke="var(--foreground)" 
        strokeOpacity={0.3} 
        strokeWidth={1} 
      />
    );
  };

  const handleCategoryClick = (id?: string) => {
    if (!id) return;
    if (selectedCategoryId) {
      // Toggle sub-category selection
      setSelectedSubCategoryId(prev => prev === id ? null : id)
      return;
    }
    const newParams = new URLSearchParams(searchParams.toString())
    newParams.set('categoryId', id)
    router.push(`${pathname}?${newParams.toString()}`, { scroll: false })
  }

  const handleBackClick = () => {
    setSelectedSubCategoryId(null)
    const newParams = new URLSearchParams(searchParams.toString())
    newParams.delete('categoryId')
    router.push(`${pathname}?${newParams.toString()}`, { scroll: false })
  }

  return (
    <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden flex flex-col">
      {/* Tabs */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setView('income')}
          className={`flex-1 py-4 px-2 text-center text-sm font-medium transition-colors border-b-2 ${
            view === 'income' 
              ? 'border-primary text-foreground' 
              : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
          }`}
        >
          Income <span className="font-semibold ml-1">{formatTotal(totalIncome)}</span>
        </button>
        <button
          onClick={() => setView('expense')}
          className={`flex-1 py-4 px-2 text-center text-sm font-medium transition-colors border-b-2 ${
            view === 'expense' 
              ? 'border-destructive text-foreground' 
              : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/30'
          }`}
        >
          Expenses <span className="font-semibold ml-1">{formatTotal(totalExpense)}</span>
        </button>
      </div>

      <div className="p-0 sm:p-6 flex flex-col min-h-0">
        {selectedCategoryId && (
          <div className="flex items-center gap-2 p-4 sm:p-0 sm:pb-4 border-b border-border sm:border-0 mb-2">
            <button 
              onClick={handleBackClick}
              className="p-1.5 hover:bg-muted rounded-md transition-colors text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h3 className="font-semibold text-lg leading-none">Breakdown</h3>
              <p className="text-sm text-muted-foreground">{selectedCategoryName}</p>
            </div>
          </div>
        )}

        {currentData.length === 0 ? (
          <div className="py-20 flex items-center justify-center">
            <p className="text-muted-foreground">No data available for this period.</p>
          </div>
        ) : (
          <>
            <div className="h-[300px] w-full mt-4 mb-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={currentData}
                    cx="50%"
                    cy="50%"
                    outerRadius="55%"
                    paddingAngle={0}
                    dataKey="value"
                    animationDuration={800}
                    animationBegin={0}
                    stroke="var(--card)"
                    strokeWidth={1}
                    label={renderCustomizedLabel}
                    labelLine={renderCustomizedLabelLine}
                    onClick={(entry: any) => handleCategoryClick(entry.payload?.id || entry.id)}
                    className={!selectedCategoryId ? "cursor-pointer" : ""}
                  >
                    {currentData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.color || COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: any) => [formatTooltip(Number(value)), 'Amount']}
                    contentStyle={{ borderRadius: '8px', border: '1px solid var(--border)', backgroundColor: 'var(--card)', color: 'var(--foreground)' }}
                    itemStyle={{ color: 'var(--foreground)', fontWeight: 500 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Custom List Legend */}
            <div className="border-t border-border mt-4 flex flex-col divide-y divide-border">
              {currentData.map((entry, index) => {
                const percent = (entry.value / total) * 100;
                return (
                  <div 
                    key={index} 
                    onClick={() => handleCategoryClick(entry.id)}
                    className={`flex items-center justify-between py-4 px-4 sm:px-2 transition-colors cursor-pointer hover:bg-muted/30 ${selectedSubCategoryId && selectedSubCategoryId !== entry.id ? 'opacity-50' : ''}`}
                  >
                    <div className="flex items-center gap-3 md:gap-4 flex-1">
                      <div 
                        className="w-12 py-1 text-center text-xs font-semibold rounded shrink-0 text-white shadow-sm"
                        style={{ backgroundColor: entry.color }}
                      >
                        {Math.round(percent)}%
                      </div>
                      <span className="text-sm font-medium text-foreground truncate">{entry.name}</span>
                    </div>
                    <div className="text-right pl-2 shrink-0">
                      <span className="text-sm font-medium text-foreground">
                        {formatTooltip(entry.value)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Transactions List */}
            {selectedCategoryId && categoryTransactions && categoryTransactions.length > 0 && (
              <div className="mt-8 border-t border-border pt-6">
                <h3 className="font-semibold text-lg px-4 sm:px-0 mb-4">
                  {selectedSubCategoryId 
                    ? `Transactions (${currentData.find(d => d.id === selectedSubCategoryId)?.name})` 
                    : 'All Category Transactions'
                  }
                </h3>
                <div className="flex flex-col divide-y divide-border">
                  {(selectedSubCategoryId 
                    ? categoryTransactions.filter(tx => tx.category_id === selectedSubCategoryId) 
                    : categoryTransactions
                  ).map((tx) => (
                    <div key={tx.id} className="flex flex-col sm:flex-row sm:items-center justify-between py-3 px-4 sm:px-2 hover:bg-muted/10 transition-colors">
                      <div className="flex-1 min-w-0 mb-1 sm:mb-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {tx.note || tx.account?.name || 'Transaction'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {formatDate(tx.transaction_date)} • {tx.account?.name}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className={`text-sm font-medium ${tx.type === 'expense' ? 'text-foreground' : 'text-success'}`}>
                          {tx.type === 'expense' ? '-' : '+'}{formatTooltip(Number(tx.amount))}
                        </p>
                      </div>
                    </div>
                  ))}
                  {selectedSubCategoryId && categoryTransactions.filter(tx => tx.category_id === selectedSubCategoryId).length === 0 && (
                    <div className="py-8 text-center text-muted-foreground text-sm">
                      No transactions found for this sub-category.
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
