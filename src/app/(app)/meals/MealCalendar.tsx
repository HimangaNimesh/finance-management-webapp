'use client'

import { useState } from 'react'
import { Plus, X, Utensils, Trash2 } from 'lucide-react'
import { addOrUpdateMeal, deleteMeal } from './actions'
import { SubmitButton } from '@/components/SubmitButton'

type Meal = {
  id: string
  day_of_week: number
  meal_type: string
  name: string
  notes: string | null
}

const DAYS = [
  { id: 1, name: 'Monday' },
  { id: 2, name: 'Tuesday' },
  { id: 3, name: 'Wednesday' },
  { id: 4, name: 'Thursday' },
  { id: 5, name: 'Friday' },
  { id: 6, name: 'Saturday' },
  { id: 0, name: 'Sunday' },
]

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner']

export function MealCalendar({ initialMeals }: { initialMeals: Meal[] }) {
  const [selectedSlot, setSelectedSlot] = useState<{ day: number, type: string, meal: Meal | null } | null>(null)
  
  // Helper to get meal for a specific slot
  const getMeal = (day: number, type: string) => {
    return initialMeals.find(m => m.day_of_week === day && m.meal_type === type) || null
  }

  const handleDelete = async () => {
    if (selectedSlot && selectedSlot.meal) {
      if (confirm('Are you sure you want to delete this meal?')) {
        await deleteMeal(selectedSlot.day, selectedSlot.type)
        setSelectedSlot(null)
      }
    }
  }

  return (
    <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
      {/* Desktop View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead>
            <tr>
              <th className="p-4 border-b border-border border-r bg-muted/50 w-32 font-medium text-muted-foreground text-sm">Day</th>
              {MEAL_TYPES.map(type => (
                <th key={type} className="p-4 border-b border-border bg-muted/50 font-medium text-foreground capitalize w-1/3">
                  <div className="flex items-center gap-2">
                    <Utensils className="w-4 h-4 text-primary/70" />
                    {type}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS.map(day => (
              <tr key={day.id} className="border-b border-border hover:bg-muted/10">
                <td className="p-4 border-r border-border font-medium text-foreground bg-muted/20">
                  {day.name}
                </td>
                {MEAL_TYPES.map(type => {
                  const meal = getMeal(day.id, type)
                  return (
                    <td key={`${day.id}-${type}`} className="p-2 align-top h-24 relative group">
                      <div 
                        onClick={() => setSelectedSlot({ day: day.id, type, meal })}
                        className={`h-full w-full rounded-lg border-2 border-dashed p-3 transition-colors cursor-pointer flex flex-col justify-center
                          ${meal 
                            ? 'border-transparent bg-primary/5 hover:bg-primary/10' 
                            : 'border-border/60 hover:border-primary/50 hover:bg-muted/30 items-center text-muted-foreground'
                          }
                        `}
                      >
                        {meal ? (
                          <>
                            <p className="font-semibold text-foreground">{meal.name}</p>
                            {meal.notes && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{meal.notes}</p>}
                          </>
                        ) : (
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-sm text-primary">
                            <Plus className="w-4 h-4" /> Add
                          </div>
                        )}
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile View */}
      <div className="md:hidden divide-y divide-border">
        {DAYS.map(day => (
          <div key={day.id} className="p-4">
            <h3 className="font-semibold text-lg text-foreground mb-3">{day.name}</h3>
            <div className="space-y-3">
              {MEAL_TYPES.map(type => {
                const meal = getMeal(day.id, type)
                return (
                  <div key={`${day.id}-${type}`} className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground capitalize">
                      <Utensils className="w-3.5 h-3.5" /> {type}
                    </div>
                    <div 
                      onClick={() => setSelectedSlot({ day: day.id, type, meal })}
                      className={`rounded-lg border-2 border-dashed p-3 transition-colors cursor-pointer
                        ${meal 
                          ? 'border-transparent bg-primary/5 hover:bg-primary/10' 
                          : 'border-border/60 hover:border-primary/50 hover:bg-muted/30 text-muted-foreground'
                        }
                      `}
                    >
                      {meal ? (
                        <>
                          <p className="font-medium text-foreground">{meal.name}</p>
                          {meal.notes && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{meal.notes}</p>}
                        </>
                      ) : (
                        <div className="flex items-center gap-1 text-sm text-primary">
                          <Plus className="w-4 h-4" /> Add meal
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Modal / Side Panel */}
      {selectedSlot && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-4 border-b border-border">
              <h3 className="font-semibold text-lg">
                {selectedSlot.meal ? 'Edit Meal' : 'Plan Meal'}
              </h3>
              <button onClick={() => setSelectedSlot(null)} className="text-muted-foreground hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form action={async (formData) => {
              const res = await addOrUpdateMeal(formData)
              if (res?.error) {
                alert(res.error)
              } else {
                setSelectedSlot(null)
              }
            }} className="p-4 space-y-4">
              
              <input type="hidden" name="day_of_week" value={selectedSlot.day} />
              <input type="hidden" name="meal_type" value={selectedSlot.type} />
              
              <div className="bg-muted/50 p-3 rounded-lg flex items-center gap-2 text-sm text-muted-foreground mb-4">
                <Utensils className="w-4 h-4" />
                <span className="capitalize text-foreground font-medium">{selectedSlot.type}</span> 
                on 
                <span className="text-foreground font-medium">{DAYS.find(d => d.id === selectedSlot.day)?.name}</span>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Meal Name *</label>
                <input 
                  type="text" 
                  name="name" 
                  defaultValue={selectedSlot.meal?.name || ''} 
                  required
                  placeholder="e.g. Spaghetti Bolognese"
                  className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50"
                  autoFocus
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Notes (Optional)</label>
                <textarea 
                  name="notes" 
                  defaultValue={selectedSlot.meal?.notes || ''} 
                  placeholder="Recipe link, ingredients, or preparation notes..."
                  className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/50 min-h-[100px]"
                />
              </div>

              <div className="pt-4 flex items-center justify-between">
                {selectedSlot.meal ? (
                  <button 
                    type="button" 
                    onClick={handleDelete}
                    className="p-2 text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                    title="Delete meal"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                ) : <div></div>}
                <div className="flex gap-2">
                  <button 
                    type="button" 
                    onClick={() => setSelectedSlot(null)}
                    className="px-4 py-2 border border-border rounded-lg text-sm font-medium hover:bg-muted"
                  >
                    Cancel
                  </button>
                  <SubmitButton type="submit" pendingText="Saving..." className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90">
                    Save Meal
                  </SubmitButton>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
