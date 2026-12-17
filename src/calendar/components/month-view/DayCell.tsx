import { memo, useMemo } from 'react'
import { format, isToday, startOfDay } from 'date-fns'
import { useCalendarStore } from '@/stores/calendar'
import EventBullet from '@/calendar/components/month-view/EventBullet'
import MonthEventBadge from '@/calendar/components/month-view/MonthEventBadge'
import { cn } from '@/lib/utils'
import { getMonthCellEvents, type IMonthCellEvent } from '@/calendar/helpers'
import type { ICalendarCell, IEvent } from '@/calendar/interfaces'
import { useCalendarLabels, useWeekStartsOn } from '@/calendar/labels'
import { useCalendarCustomization } from '@/calendar/customization'

interface DayCellProps {
  cell: ICalendarCell
  /** Pre-bucketed events for this cell (fast O(1) path from CalendarMonthView). */
  cellEvents?: IMonthCellEvent[]
  /** Fallback when DayCell is rendered standalone without pre-bucketed `cellEvents`. */
  events?: IEvent[]
  eventPositions?: Record<string, number>
  onOpenDetails?: (event: IEvent) => void
  onSelectDay?: (date: Date) => void
}

/** Stock list height (`lg:h-[94px]`) is sized for exactly 3 badge slots. */
const DEFAULT_MAX_VISIBLE_EVENTS = 3
const DEFAULT_LIST_HEIGHT = 94

function DayCell({
  cell,
  cellEvents: prebucketedEvents,
  events,
  eventPositions,
  onOpenDetails,
  onSelectDay,
}: DayCellProps) {
  const labels = useCalendarLabels()
  const weekStartsOn = useWeekStartsOn()
  const setSelectedDate = useCalendarStore((s) => s.setSelectedDate)
  const { maxEventsPerDayCell, onShowMore, classNames, dayCellClassName } =
    useCalendarCustomization()

  const cellEvents = useMemo(
    () =>
      prebucketedEvents ??
      getMonthCellEvents(cell.date, events ?? [], eventPositions ?? {}),
    [prebucketedEvents, cell.date, events, eventPositions]
  )

  const cellStartDate = useMemo(() => startOfDay(cell.date), [cell.date])
  const dateString = useMemo(() => format(cell.date, 'yyyy-MM-dd'), [cell.date])

  const eventsByPosition = useMemo(() => {
    const slots: (IMonthCellEvent | undefined)[] = Array.from(
      { length: maxEventsPerDayCell },
      () => undefined
    )
    for (let i = 0; i < cellEvents.length; i++) {
      const ev = cellEvents[i]!
      if (ev.position >= 0 && ev.position < maxEventsPerDayCell && !slots[ev.position]) {
        slots[ev.position] = ev
      }
    }
    return slots
  }, [cellEvents, maxEventsPerDayCell])

  const isFirstColumn = cell.date.getDay() === weekStartsOn
  const isDefaultMax = maxEventsPerDayCell === DEFAULT_MAX_VISIBLE_EVENTS
  const hiddenCount = cellEvents.length - maxEventsPerDayCell

  function handleClick() {
    setSelectedDate(cell.date)
    onSelectDay?.(cell.date)
  }

  const moreLabel = (
    <>
      <span className="sm:hidden">+{hiddenCount}</span>
      <span className="hidden sm:inline"> {labels.moreEvents(hiddenCount)}</span>
    </>
  )

  return (
    <div
      data-date={dateString}
      className={cn(
        'flex h-full flex-col gap-1 border-l border-t py-1.5 lg:pb-2 lg:pt-1',
        isFirstColumn && 'border-l-0',
        classNames?.dayCell,
        dayCellClassName?.(cell.date)
      )}
    >
      <button
        className={cn(
          'flex size-6 translate-x-1 items-center justify-center rounded-full text-xs font-semibold hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring lg:px-2',
          !cell.currentMonth && 'opacity-20',
          isToday(cell.date) && 'bg-primary font-bold text-primary-foreground hover:bg-primary'
        )}
        onClick={handleClick}
      >
        {cell.day}
      </button>

      <div
        className={cn(
          'flex h-6 gap-1 px-2 lg:flex-col lg:gap-2 lg:px-0',
          isDefaultMax ? 'lg:h-[94px]' : 'bc-day-cell-list',
          !cell.currentMonth && 'opacity-50'
        )}
        style={
          isDefaultMax
            ? undefined
            : // `.bc-day-cell-list` reads this at the lg breakpoint; each slot keeps
              // the stock ~31px so the cell grows proportionally with the cap.
              ({
                '--bc-day-cell-list-height': `${
                  (DEFAULT_LIST_HEIGHT / DEFAULT_MAX_VISIBLE_EVENTS) * maxEventsPerDayCell
                }px`,
              } as React.CSSProperties)
        }
      >
        {eventsByPosition.map((event, position) => (
            <div key={position} className="lg:flex-1">
              {event && (
                <>
                  {/* Below `lg` the bullet is the ONLY chip rendered, so it carries
                      the same button wiring the badge has or the event is unreachable. */}
                  <div
                    role="button"
                    tabIndex={0}
                    data-event-id={event.id}
                    data-event-bullet=""
                    className="lg:hidden"
                    onClick={() => onOpenDetails?.(event)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onOpenDetails?.(event)
                      }
                    }}
                  >
                    <EventBullet color={event.color} />
                  </div>
                  <MonthEventBadge
                    className="hidden lg:flex"
                    event={event}
                    cellDate={cellStartDate}
                    onOpenDetails={onOpenDetails}
                  />
                </>
              )}
            </div>
        ))}
      </div>

      {hiddenCount > 0 &&
        (onShowMore ? (
          <button
            type="button"
            className={cn(
              'h-4.5 px-1.5 text-left text-xs font-semibold text-muted-foreground hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              !cell.currentMonth && 'opacity-50'
            )}
            onClick={() => onShowMore(dateString)}
          >
            {moreLabel}
          </button>
        ) : (
          <p
            className={cn(
              'h-4.5 px-1.5 text-xs font-semibold text-muted-foreground',
              !cell.currentMonth && 'opacity-50'
            )}
          >
            <span className="sm:hidden">+{hiddenCount}</span>
            <span className="hidden sm:inline">
              {' '}
              {labels.moreEvents(hiddenCount)}
            </span>
          </p>
        ))}
    </div>
  )
}

export default memo(DayCell)
