import { useMemo } from 'react'
import { useCalendarStore } from '@/stores/calendar'
import { useCalendarGrid } from '@/calendar/hooks/useCalendarGrid'
import { useEventPositioning } from '@/calendar/hooks/useEventPositioning'
import DayCell from '@/calendar/components/month-view/DayCell'
import type { IEvent } from '@/calendar/interfaces'
import { useCalendarLabels, useWeekStartsOn } from '@/calendar/labels'
import { weekdayLabels, groupMonthEventsByDay, toDateKey, type IMonthCellEvent } from '@/calendar/helpers'
import { useCalendarCustomization } from '@/calendar/customization'

const EMPTY_CELL_EVENTS: IMonthCellEvent[] = []

interface CalendarMonthViewProps {
  singleDayEvents: IEvent[]
  multiDayEvents: IEvent[]
  onOpenDetails?: (event: IEvent) => void
  onSelectDay?: (date: Date) => void
}

export default function CalendarMonthView({
  singleDayEvents,
  multiDayEvents,
  onOpenDetails,
  onSelectDay,
}: CalendarMonthViewProps) {
  const labels = useCalendarLabels()
  const weekStartsOn = useWeekStartsOn()
  const selectedDate = useCalendarStore((s) => s.selectedDate)
  const { maxEventsPerDayCell } = useCalendarCustomization()

  const { cells } = useCalendarGrid(selectedDate, weekStartsOn)
  const { eventPositions } = useEventPositioning(
    multiDayEvents,
    singleDayEvents,
    selectedDate,
    maxEventsPerDayCell
  )

  const allEvents = useMemo(
    () => [...multiDayEvents, ...singleDayEvents],
    [multiDayEvents, singleDayEvents]
  )

  const eventsByDay = useMemo(
    () => groupMonthEventsByDay(cells, allEvents, eventPositions),
    [cells, allEvents, eventPositions]
  )

  const WEEK_DAYS = useMemo(() => weekdayLabels(labels, weekStartsOn), [labels, weekStartsOn])

  return (
    <div>
      <div className="grid grid-cols-7 divide-x">
        {WEEK_DAYS.map((day) => (
          <div key={day} className="flex items-center justify-center py-2">
            <span className="text-xs font-medium text-muted-foreground">{day}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 overflow-hidden">
        {cells.map((cell) => {
          const dayKey = toDateKey(cell.date)
          return (
            <DayCell
              key={dayKey}
              cell={cell}
              cellEvents={eventsByDay.get(dayKey) ?? EMPTY_CELL_EVENTS}
              onOpenDetails={onOpenDetails}
              onSelectDay={onSelectDay}
            />
          )
        })}
      </div>
    </div>
  )
}
