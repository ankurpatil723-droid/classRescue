import { formatPeriodRange, formatRoomLabel } from "./data";
import type { StudentNotice, TimetableSlot } from "./types";

const MAX_NOTICE_LENGTH = 300;

function trimNotice(text: string): string {
  if (text.length <= MAX_NOTICE_LENGTH) return text;
  return text.slice(0, MAX_NOTICE_LENGTH - 3).trimEnd() + "...";
}

/**
 * Generates template-based student notices ONLY for applied changed, moved, or unresolved classes.
 * No AI is used here. Each notice is strictly under 300 characters.
 */
export function generateStudentNotices(
  timetable: readonly TimetableSlot[]
): StudentNotice[] {
  const notices: StudentNotice[] = [];

  for (const slot of timetable) {
    if (slot.status === "unchanged") continue;

    const origRange = formatPeriodRange(slot.originalPeriodId);
    const origRoom = formatRoomLabel(slot.originalRoom);
    const curRange = formatPeriodRange(slot.periodId);
    const curRoom = formatRoomLabel(slot.room);

    if (slot.status === "unresolved") {
      notices.push({
        slotId: slot.id,
        className: slot.className,
        subject: slot.subject,
        status: "unresolved",
        text: trimNotice(
          `${slot.className}: ${slot.subject} (${origRange}) cannot be covered as of now. Please wait for an update.`
        ),
      });
      continue;
    }

    if (slot.status === "moved") {
      const teacherNote =
        slot.teacher !== slot.originalTeacher
          ? ` with ${slot.teacher} instead of ${slot.originalTeacher}`
          : ` with ${slot.teacher}`;
      notices.push({
        slotId: slot.id,
        className: slot.className,
        subject: slot.subject,
        status: "moved",
        text: trimNotice(
          `${slot.className}: Today's ${slot.subject} (${origRange}, ${origRoom}) is moved to ${curRange}, ${curRoom}${teacherNote}. - Timetable Coordinator`
        ),
      });
      continue;
    }

    // status === "changed" (same time)
    const teacherChanged = slot.teacher !== slot.originalTeacher;
    const roomChanged = slot.room !== slot.originalRoom;

    if (teacherChanged && roomChanged) {
      notices.push({
        slotId: slot.id,
        className: slot.className,
        subject: slot.subject,
        status: "changed",
        text: trimNotice(
          `${slot.className}: Today's ${slot.subject} (${curRange}) will be taken by ${slot.teacher} instead of ${slot.originalTeacher} in ${curRoom} instead of ${origRoom}. - Timetable Coordinator`
        ),
      });
    } else if (teacherChanged) {
      notices.push({
        slotId: slot.id,
        className: slot.className,
        subject: slot.subject,
        status: "changed",
        text: trimNotice(
          `${slot.className}: Today's ${slot.subject} (${curRange}, ${curRoom}) will be taken by ${slot.teacher} instead of ${slot.originalTeacher}. - Timetable Coordinator`
        ),
      });
    } else if (roomChanged) {
      notices.push({
        slotId: slot.id,
        className: slot.className,
        subject: slot.subject,
        status: "changed",
        text: trimNotice(
          `${slot.className}: Today's ${slot.subject} (${curRange}) has moved to ${curRoom} instead of ${origRoom} (${slot.teacher}). - Timetable Coordinator`
        ),
      });
    }
  }

  return notices;
}

export function formatCopyAllNotices(notices: readonly StudentNotice[]): string {
  return notices.map((n) => n.text).join("\n\n");
}

export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

