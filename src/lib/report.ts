import { RoomState, SessionReport } from "@/types";
import { roomActivity } from "./room-logic";

const KEY = "spark_reports_v2";

/** Everything here is measured. What was not measured is null, never estimated. */
export function buildReport(room: RoomState, now: number, notes?: string): SessionReport {
  const rate = (rows: RoomState["stats"]) => {
    const expected = rows.reduce((a, r) => a + r.expected, 0);
    return expected ? Math.round((rows.reduce((a, r) => a + r.answered, 0) / expected) * 100) : null;
  };
  const scored = room.stats.filter((s) => s.correct !== undefined && s.answered > 0);
  const answeredScored = scored.reduce((a, r) => a + r.answered, 0);
  const stages = room.session?.stages ?? [];

  const activities: SessionReport["activities"] = stages.length
    ? stages.map((s, i) => ({
        titleAr: s.titleAr,
        stageType: s.stageType,
        durationMinutes: s.durationMinutes,
        percent: rate(room.stats.filter((r) => r.stageIndex === i)),
        done: room.completedStages.includes(i),
      }))
    : [];
  const listed = new Set(stages.map((s) => s.activity.slug));
  if (!stages.length) {
    const act = roomActivity(room);
    const first = room.stats[0]?.activitySlug ?? act.slug;
    const title = room.stats[0]?.activityTitleAr ?? act.titleAr;
    if (!room.extraActivities.some((e) => e.slug === first)) {
      activities.push({ titleAr: title, percent: rate(room.stats.filter((r) => r.activitySlug === first)), done: true });
      listed.add(first);
    }
  }
  for (const extra of room.extraActivities) {
    activities.push({
      titleAr: extra.titleAr,
      percent: rate(room.stats.filter((r) => r.activitySlug === extra.slug && (r.stageIndex === -1 || !stages.length))),
      done: true,
    });
  }

  const measured = activities.filter((a) => a.percent !== null).sort((a, b) => b.percent! - a.percent!);
  const end = room.endedAt ?? now;
  return {
    id: `${room.code}-${room.startedAt ?? room.createdAt}`,
    sessionTitleAr: room.session?.titleAr ?? roomActivity(room).titleAr,
    createdAt: end,
    plannedDurationMinutes: room.session?.totalDuration ?? null,
    actualDurationMinutes: Math.max(1, Math.round((end - (room.startedAt ?? room.createdAt)) / 60000)),
    participantCount: room.players.length || null,
    participationPercent: rate(room.stats),
    accuracyPercent: answeredScored ? Math.round((scored.reduce((a, r) => a + (r.correct ?? 0), 0) / answeredScored) * 100) : null,
    completedStagesCount: stages.length ? room.completedStages.length : activities.length,
    totalStagesCount: stages.length || activities.length,
    topActivity: measured.length > 1 ? { titleAr: measured[0].titleAr, percent: measured[0].percent! } : null,
    pulseHistory: room.pulses,
    activities,
    leaders: [...room.players].filter((p) => p.score > 0).sort((a, b) => b.score - a.score).slice(0, 5)
      .map(({ nickname, avatar, score }) => ({ nickname, avatar, score })),
    facilitatorNotes: notes,
  };
}

export function loadReports(): SessionReport[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function saveReport(report: SessionReport): void {
  try {
    const rest = loadReports().filter((r) => r.id !== report.id);
    localStorage.setItem(KEY, JSON.stringify([report, ...rest].slice(0, 50)));
  } catch {}
}
