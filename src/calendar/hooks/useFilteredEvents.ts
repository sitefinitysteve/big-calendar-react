import { useMemo } from 'react'
import { parseISO, isSameDay, startOfWeek, endOfWeek } from 'date-fns'
import { useCalendarStore } from '@/stores/calendar'
import type { IEvent } from '@/calendar/interfaces'
import type { TCalendarView, TWeekStartsOn } from '@/calendar/types'

const EMPTY_EVENTS: IEvent[] = []

export function useFilteredEvents(view: TCalendarView, weekStartsOn: TWeekStartsOn = 0) {
  const selectedDate = useCalendarStore((s) => s.selectedDate)
  const selectedUserId = useCalendarStore((s) => s.selectedUserId)
  const events = useCalendarStore((s) => s.events)

  const { filteredEvents, singleDayEvents, multiDayEvents } = useMemo(() => {
    let rangeStart: Date
    let rangeEnd: Date

    if (view === 'year') {
      rangeStart = new Date(selectedDate.getFullYear(), 0, 1)
      rangeEnd = new Date(selectedDate.getFullYear(), 11, 31, 23, 59, 59, 999)
    } else if (view === 'month' || view === 'agenda') {
      rangeStart = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
      rangeEnd = new Date(selectedDate.getFullYear(), selectedDate.getMonth() + 1, 0, 23, 59, 59, 999)
    } else if (view === 'week') {
      rangeStart = startOfWeek(selectedDate, { weekStartsOn })
      rangeEnd = endOfWeek(selectedDate, { weekStartsOn })
    } else if (view === 'day') {
      rangeStart = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), 0, 0, 0)
      rangeEnd = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), 23, 59, 59)
    } else {
      return { filteredEvents: EMPTY_EVENTS, singleDayEvents: EMPTY_EVENTS, multiDayEvents: EMPTY_EVENTS }
    }

    const rangeStartMs = rangeStart.getTime()
    const rangeEndMs = rangeEnd.getTime()
    const filterByUser = selectedUserId !== 'all'

    const filtered: IEvent[] = []
    const singleDay: IEvent[] = []
    const multiDay: IEvent[] = []

    for (let i = 0; i < events.length; i++) {
      const event = events[i]!
      if (filterByUser && event.user.id !== selectedUserId) continue

      const eventStartDate = parseISO(event.startDate)
      const eventEndDate = parseISO(event.endDate)

      if (eventStartDate.getTime() <= rangeEndMs && eventEndDate.getTime() >= rangeStartMs) {
        filtered.push(event)
        if (!event.isAllDay && isSameDay(eventStartDate, eventEndDate)) {
          singleDay.push(event)
        } else {
          multiDay.push(event)
        }
      }
    }

    return { filteredEvents: filtered, singleDayEvents: singleDay, multiDayEvents: multiDay }
  }, [events, selectedDate, selectedUserId, view, weekStartsOn])

  // For year view only: skip allocating shallow copies in month/week/day/agenda views.
  const eventStartDates = useMemo(
    () => (view === 'year' ? filteredEvents.map((event) => ({ ...event, endDate: event.startDate })) : EMPTY_EVENTS),
    [filteredEvents, view]
  )

  return { filteredEvents, singleDayEvents, multiDayEvents, eventStartDates }
}
