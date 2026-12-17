import {
  addDays,
  addMonths,
  addWeeks,
  subDays,
  subMonths,
  subWeeks,
  isSameWeek,
  isSameDay,
  isSameMonth,
  startOfWeek,
  startOfMonth,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  differenceInMinutes,
  differenceInDays,
  endOfYear,
  startOfYear,
  subYears,
  addYears,
  isSameYear,
  isWithinInterval,
} from 'date-fns'

import type { Locale } from 'date-fns'
import { datePattern } from '@/calendar/date-format'
import type { ICalendarCell, IEvent } from '@/calendar/interfaces'
import type { ICalendarLabels } from '@/calendar/labels'
import type { TCalendarView, TVisibleHours, TWeekStartsOn, TWorkingHours } from '@/calendar/types'

// ================ Week-start helper functions ================ //

/** Rotates a Sunday-first list of seven weekday items so `weekStartsOn` comes first. */
export function rotateWeekdays<T>(sundayFirst: readonly T[], weekStartsOn: TWeekStartsOn = 0): T[] {
  return [...sundayFirst.slice(weekStartsOn), ...sundayFirst.slice(0, weekStartsOn)]
}

/** Number of blank/leading cells before day 1 of `date`'s month in a `weekStartsOn`-first grid. */
export function leadingDays(date: Date, weekStartsOn: TWeekStartsOn = 0): number {
  return (new Date(date.getFullYear(), date.getMonth(), 1).getDay() - weekStartsOn + 7) % 7
}

/** The label set's weekday abbreviations, rotated to start on `weekStartsOn`. */
export function weekdayLabels(labels: ICalendarLabels, weekStartsOn: TWeekStartsOn = 0): string[] {
  return rotateWeekdays(
    [
      labels.weekdaySun,
      labels.weekdayMon,
      labels.weekdayTue,
      labels.weekdayWed,
      labels.weekdayThu,
      labels.weekdayFri,
      labels.weekdaySat,
    ],
    weekStartsOn
  )
}

// ================ Header helper functions ================ //

export function rangeText(view: TCalendarView, date: Date, locale?: Locale, weekStartsOn: TWeekStartsOn = 0) {
  const formatString = datePattern(locale)
  const opts = locale ? { locale } : undefined
  let start: Date
  let end: Date

  switch (view) {
    case 'agenda':
      start = startOfMonth(date)
      end = endOfMonth(date)
      break
    case 'year':
      start = startOfYear(date)
      end = endOfYear(date)
      break
    case 'month':
      start = startOfMonth(date)
      end = endOfMonth(date)
      break
    case 'week':
      start = startOfWeek(date, { weekStartsOn })
      end = endOfWeek(date, { weekStartsOn })
      break
    case 'day':
      return format(date, formatString, opts)
    default:
      return 'Error while formatting '
  }

  return `${format(start, formatString, opts)} - ${format(end, formatString, opts)}`
}

export function navigateDate(date: Date, view: TCalendarView, direction: 'previous' | 'next'): Date {
  const operations = {
    agenda: direction === 'next' ? addMonths : subMonths,
    year: direction === 'next' ? addYears : subYears,
    month: direction === 'next' ? addMonths : subMonths,
    week: direction === 'next' ? addWeeks : subWeeks,
    day: direction === 'next' ? addDays : subDays,
  }

  return operations[view](date, 1)
}

export function getEventsCount(
  events: IEvent[],
  date: Date,
  view: TCalendarView,
  weekStartsOn: TWeekStartsOn = 0
): number {
  const compareFns = {
    agenda: isSameMonth,
    year: isSameYear,
    day: isSameDay,
    week: (a: Date, b: Date) => isSameWeek(a, b, { weekStartsOn }),
    month: isSameMonth,
  }

  return events.filter(event => compareFns[view](new Date(event.startDate), date)).length
}

// ================ Week and day view helper functions ================ //

export function getCurrentEvents(events: IEvent[]) {
  const now = new Date()
  return events.filter(event => isWithinInterval(now, { start: parseISO(event.startDate), end: parseISO(event.endDate) })) || null
}

export function groupEvents(dayEvents: IEvent[]) {
  const sortedEvents = dayEvents.sort((a, b) => parseISO(a.startDate).getTime() - parseISO(b.startDate).getTime())
  const groups: IEvent[][] = []

  for (const event of sortedEvents) {
    const eventStart = parseISO(event.startDate)

    let placed = false
    for (const group of groups) {
      const lastEventInGroup = group[group.length - 1]!
      const lastEventEnd = parseISO(lastEventInGroup.endDate)

      if (eventStart >= lastEventEnd) {
        group.push(event)
        placed = true
        break
      }
    }

    if (!placed) groups.push([event])
  }

  return groups
}

export function getEventBlockStyle(event: IEvent, day: Date, groupIndex: number, groupSize: number, visibleHoursRange?: { from: number; to: number }) {
  const startDate = parseISO(event.startDate)
  const dayStart = new Date(day.setHours(0, 0, 0, 0))
  const eventStart = startDate < dayStart ? dayStart : startDate
  const startMinutes = differenceInMinutes(eventStart, dayStart)

  let top

  if (visibleHoursRange) {
    const visibleStartMinutes = visibleHoursRange.from * 60
    const visibleEndMinutes = visibleHoursRange.to * 60
    const visibleRangeMinutes = visibleEndMinutes - visibleStartMinutes
    top = ((startMinutes - visibleStartMinutes) / visibleRangeMinutes) * 100
  } else {
    top = (startMinutes / 1440) * 100
  }

  const width = 100 / groupSize
  const left = groupIndex * width

  return { top: `${top}%`, width: `${width}%`, left: `${left}%` }
}

export function isWorkingHour(day: Date, hour: number, workingHours: TWorkingHours) {
  const dayIndex = day.getDay() as keyof typeof workingHours
  const dayHours = workingHours[dayIndex]!
  return hour >= dayHours.from && hour < dayHours.to
}

export function getVisibleHours(visibleHours: TVisibleHours, singleDayEvents: IEvent[]) {
  let earliestEventHour = visibleHours.from
  let latestEventHour = visibleHours.to

  singleDayEvents.forEach(event => {
    const startHour = parseISO(event.startDate).getHours()
    const endTime = parseISO(event.endDate)
    const endHour = endTime.getHours() + (endTime.getMinutes() > 0 ? 1 : 0)
    if (startHour < earliestEventHour) earliestEventHour = startHour
    if (endHour > latestEventHour) latestEventHour = endHour
  })

  latestEventHour = Math.min(latestEventHour, 24)

  const hours = Array.from({ length: latestEventHour - earliestEventHour }, (_, i) => i + earliestEventHour)

  return { hours, earliestEventHour, latestEventHour }
}

// ================ Month view helper functions ================ //

export function getCalendarCells(selectedDate: Date, weekStartsOn: TWeekStartsOn = 0): ICalendarCell[] {
  const currentYear = selectedDate.getFullYear()
  const currentMonth = selectedDate.getMonth()

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate()

  const daysInMonth = getDaysInMonth(currentYear, currentMonth)
  const firstDayOfMonth = leadingDays(selectedDate, weekStartsOn)
  const daysInPrevMonth = getDaysInMonth(currentYear, currentMonth - 1)
  const totalDays = firstDayOfMonth + daysInMonth

  const prevMonthCells = Array.from({ length: firstDayOfMonth }, (_, i) => ({
    day: daysInPrevMonth - firstDayOfMonth + i + 1,
    currentMonth: false,
    date: new Date(currentYear, currentMonth - 1, daysInPrevMonth - firstDayOfMonth + i + 1),
  }))

  const currentMonthCells = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    currentMonth: true,
    date: new Date(currentYear, currentMonth, i + 1),
  }))

  const nextMonthCells = Array.from({ length: (7 - (totalDays % 7)) % 7 }, (_, i) => ({
    day: i + 1,
    currentMonth: false,
    date: new Date(currentYear, currentMonth + 1, i + 1),
  }))

  return [...prevMonthCells, ...currentMonthCells, ...nextMonthCells]
}

export interface IMonthCellEvent extends IEvent {
  position: number
  isMultiDay: boolean
}

/** Fast local-date key (`YYYY-M-D`) for internal day-bucket maps. */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export function calculateMonthEventPositions(
  multiDayEvents: IEvent[],
  singleDayEvents: IEvent[],
  selectedDate: Date,
  maxVisible = 3
) {
  const year = selectedDate.getFullYear()
  const month = selectedDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const monthStart = new Date(year, month, 1, 0, 0, 0, 0)
  const monthEnd = new Date(year, month, daysInMonth, 23, 59, 59, 999)

  const eventPositions: Record<string, number> = {}
  // Indexed 0..daysInMonth-1 -> boolean[maxVisible]
  const occupied: boolean[][] = Array.from({ length: daysInMonth }, () =>
    Array.from({ length: maxVisible }, () => false)
  )

  const parsedMulti = multiDayEvents
    .map((event) => {
      const start = parseISO(event.startDate)
      const end = parseISO(event.endDate)
      return {
        event,
        start,
        end,
        startMs: start.getTime(),
        duration: differenceInDays(end, start),
      }
    })
    .sort((a, b) => b.duration - a.duration || a.startMs - b.startMs)

  const parsedSingle = singleDayEvents
    .map((event) => {
      const start = parseISO(event.startDate)
      const end = parseISO(event.endDate)
      return {
        event,
        start,
        end,
        startMs: start.getTime(),
      }
    })
    .sort((a, b) => a.startMs - b.startMs)

  const assign = (item: { event: IEvent; start: Date; end: Date }) => {
    const startIdx = item.start < monthStart ? 0 : item.start.getDate() - 1
    const endIdx = item.end > monthEnd ? daysInMonth - 1 : item.end.getDate() - 1

    if (startIdx > endIdx || startIdx >= daysInMonth || endIdx < 0) return

    let position = -1
    for (let slot = 0; slot < maxVisible; slot++) {
      let free = true
      for (let d = startIdx; d <= endIdx; d++) {
        if (occupied[d]![slot]) {
          free = false
          break
        }
      }
      if (free) {
        position = slot
        break
      }
    }

    if (position !== -1) {
      for (let d = startIdx; d <= endIdx; d++) {
        occupied[d]![position] = true
      }
      eventPositions[item.event.id] = position
    }
  }

  for (let i = 0; i < parsedMulti.length; i++) assign(parsedMulti[i]!)
  for (let i = 0; i < parsedSingle.length; i++) assign(parsedSingle[i]!)

  return eventPositions
}

/**
 * Bucket all month-view events into a `toDateKey(date)` map in a single O(Events)
 * pass instead of re-scanning and re-parsing every event for all 35-42 cells.
 */
export function groupMonthEventsByDay(
  cells: ICalendarCell[],
  events: IEvent[],
  eventPositions: Record<string, number>
): Map<string, IMonthCellEvent[]> {
  const buckets = new Map<string, IMonthCellEvent[]>()
  if (cells.length === 0 || events.length === 0) return buckets

  const firstCell = cells[0]!.date
  const lastCell = cells[cells.length - 1]!.date
  const gridStart = new Date(firstCell.getFullYear(), firstCell.getMonth(), firstCell.getDate(), 0, 0, 0, 0)
  const gridEnd = new Date(lastCell.getFullYear(), lastCell.getMonth(), lastCell.getDate(), 23, 59, 59, 999)

  for (let i = 0; i < events.length; i++) {
    const event = events[i]!
    const eventStart = parseISO(event.startDate)
    const eventEnd = parseISO(event.endDate)

    if (eventEnd < gridStart || eventStart > gridEnd) continue

    const isMultiDay = !isSameDay(eventStart, eventEnd) || !!event.isAllDay
    const cellEvent: IMonthCellEvent = {
      ...event,
      position: eventPositions[event.id] ?? -1,
      isMultiDay,
    }

    const startDay = eventStart < gridStart
      ? gridStart
      : new Date(eventStart.getFullYear(), eventStart.getMonth(), eventStart.getDate())
    const endDay = eventEnd > gridEnd
      ? new Date(lastCell.getFullYear(), lastCell.getMonth(), lastCell.getDate())
      : new Date(eventEnd.getFullYear(), eventEnd.getMonth(), eventEnd.getDate())

    // Fast path: 99% of calendar events start and end on the same day.
    if (
      startDay.getFullYear() === endDay.getFullYear() &&
      startDay.getMonth() === endDay.getMonth() &&
      startDay.getDate() === endDay.getDate()
    ) {
      const key = toDateKey(startDay)
      let list = buckets.get(key)
      if (!list) {
        list = []
        buckets.set(key, list)
      }
      list.push(cellEvent)
      continue
    }

    const cursor = new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate())
    while (cursor <= endDay) {
      const key = toDateKey(cursor)
      let list = buckets.get(key)
      if (!list) {
        list = []
        buckets.set(key, list)
      }
      list.push(cellEvent)
      cursor.setDate(cursor.getDate() + 1)
    }
  }

  buckets.forEach((list) => {
    if (list.length > 1) {
      list.sort((a, b) => {
        if (a.isMultiDay && !b.isMultiDay) return -1
        if (!a.isMultiDay && b.isMultiDay) return 1
        return a.position - b.position
      })
    }
  })

  return buckets
}

export function getMonthCellEvents(date: Date, events: IEvent[], eventPositions: Record<string, number>) {
  const eventsForDate = events.filter(event => {
    const eventStart = parseISO(event.startDate)
    const eventEnd = parseISO(event.endDate)
    return (date >= eventStart && date <= eventEnd) || isSameDay(date, eventStart) || isSameDay(date, eventEnd)
  })

  return eventsForDate
    .map(event => ({
      ...event,
      position: eventPositions[event.id] ?? -1,
      isMultiDay: !isSameDay(parseISO(event.startDate), parseISO(event.endDate)) || !!event.isAllDay,
    }))
    .sort((a, b) => {
      if (a.isMultiDay && !b.isMultiDay) return -1
      if (!a.isMultiDay && b.isMultiDay) return 1
      return a.position - b.position
    })
}
