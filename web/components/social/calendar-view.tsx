"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ScheduledPostItem } from "@/lib/api-social";
import { PostCard } from "./post-card";

interface CalendarViewProps {
  posts: ScheduledPostItem[];
  onSelectDate: (date: Date) => void;
  onPublishNow: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (post: ScheduledPostItem) => void;
}

export function CalendarView({ posts, onSelectDate, onPublishNow, onDelete, onEdit }: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(() => new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const monthLabel = useMemo(() => {
    return currentDate.toLocaleDateString([], { month: "long", year: "numeric" });
  }, [currentDate]);

  const daysInMonth = useMemo(() => {
    const startOfMonth = new Date(year, month, 1);
    const startDayOfWeek = startOfMonth.getDay(); // 0 is Sunday
    const daysCount = new Date(year, month + 1, 0).getDate();

    const days: Array<{ date: Date; isCurrentMonth: boolean }> = [];

    // Previous month padding
    const prevMonthDays = new Date(year, month, 0).getDate();
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, prevMonthDays - i),
        isCurrentMonth: false,
      });
    }

    // Current month days
    for (let day = 1; day <= daysCount; day++) {
      days.push({
        date: new Date(year, month, day),
        isCurrentMonth: true,
      });
    }

    // Trailing days to fill 35 or 42 cells
    const remaining = 35 - days.length >= 0 ? 35 - days.length : 42 - days.length;
    for (let day = 1; day <= remaining; day++) {
      days.push({
        date: new Date(year, month + 1, day),
        isCurrentMonth: false,
      });
    }

    return days;
  }, [year, month]);

  const postsByDateStr = useMemo(() => {
    const map = new Map<string, ScheduledPostItem[]>();
    posts.forEach((post) => {
      const d = new Date(post.scheduled_for);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const existing = map.get(key) || [];
      map.set(key, [...existing, post]);
    });
    return map;
  }, [posts]);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const isToday = (d: Date) => {
    const today = new Date();
    return d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  };

  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="flex flex-col gap-4">
      {/* Calendar Header */}
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-lg text-foreground">{monthLabel}</h2>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setCurrentDate(new Date())}>
            Today
          </Button>
          <Button variant="outline" size="icon" className="size-8" onClick={handlePrevMonth}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="icon" className="size-8" onClick={handleNextMonth}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      {/* Grid */}
      <div className="overflow-x-auto rounded-2xl bg-background/60">
        <div className="min-w-[640px]">
          {/* Weekday headers */}
          <div className="grid grid-cols-7 bg-muted/40 text-center text-xs font-medium text-muted-foreground">
            {weekdays.map((w) => (
              <div key={w} className="py-2.5">
                {w}
              </div>
            ))}
          </div>

          {/* Days cells */}
          <div className="grid grid-cols-7 divide-x divide-y divide-border/30 text-xs">
          {daysInMonth.map(({ date, isCurrentMonth }, idx) => {
            const dateKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
            const dayPosts = postsByDateStr.get(dateKey) || [];
            const today = isToday(date);

            return (
              <div
                key={idx}
                className={cn(
                  "group relative min-h-[58px] p-1.5 transition-colors hover:bg-muted/30",
                  !isCurrentMonth && "bg-muted/15 text-muted-foreground/60"
                )}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full text-[11px] font-semibold",
                      today ? "bg-primary text-primary-foreground font-bold" : "text-muted-foreground"
                    )}
                  >
                    {date.getDate()}
                  </span>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-4 opacity-0 group-hover:opacity-100 transition-opacity p-0"
                    onClick={() => onSelectDate(date)}
                    title="Schedule post on this date"
                  >
                    <Plus className="size-2.5" />
                  </Button>
                </div>

                {/* Posts preview list in this day */}
                <div className="mt-1 flex flex-col gap-0.5">
                  {dayPosts.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => onEdit(post)}
                      className={cn(
                        "w-full truncate rounded px-1 py-0 text-left text-[10px] font-medium transition-colors border",
                        post.status === "published"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                          : "border-border bg-card hover:bg-accent text-foreground"
                      )}
                    >
                      {post.title}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        </div>
      </div>
    </div>
  );
}
