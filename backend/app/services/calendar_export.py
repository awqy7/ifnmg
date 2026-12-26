from datetime import UTC, datetime, timedelta

from app.services.moodle_file_service import strip_moodle_secrets


def _text(value):
    return (value.replace("\\", "\\\\").replace(",", "\\,").replace(";", "\\;")
            .replace("\r\n", "\n").replace("\r", "\n").replace("\n", "\\n"))


def _fold(line):
    # A continuação começa com um espaço, incluído no limite de 75 octetos.
    parts = []
    size = 0
    for char in line:
        width = len(char.encode())
        if size + width > 75:
            parts.append("\r\n ")
            size = 1
        parts.append(char)
        size += width
    return "".join(parts)


def _utc(value):
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    return value.astimezone(UTC).strftime("%Y%m%dT%H%M%SZ")


def calendar_export(rows):
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//IFNMG Assistente//PT",
             "CALSCALE:GREGORIAN"]
    stamp = _utc(datetime.now(UTC))
    for activity, course in rows:
        due = activity.due_date
        if not due or activity.status not in ("pending", "late"):
            continue
        summary = _text(f"[{course or 'Disciplina'}] {activity.title}")
        description = _text(f"Status: {activity.status}\n{strip_moodle_secrets(activity.url)}")
        lines.extend(["BEGIN:VEVENT", f"UID:{activity.id}@ifnmg-assistente",
                      f"DTSTAMP:{stamp}", f"DTSTART:{_utc(due)}",
                      f"DTEND:{_utc(due + timedelta(minutes=30))}",
                      f"SUMMARY:{summary}", f"DESCRIPTION:{description}", "STATUS:CONFIRMED"])
        for trigger in ("-P1D", "-PT6H"):
            lines.extend(["BEGIN:VALARM", f"TRIGGER:{trigger}", "ACTION:DISPLAY",
                          f"DESCRIPTION:{summary}", "END:VALARM"])
        lines.append("END:VEVENT")
    lines.append("END:VCALENDAR")
    return "".join(_fold(line) + "\r\n" for line in lines)
