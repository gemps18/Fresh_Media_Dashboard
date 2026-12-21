import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { CalendarX, ExternalLink, Trash2, Video, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import SidePanel from "@/components/ui/SidePanel";
import { useAccountStore } from "@/store/useAccountStore";
import { useEventStore } from "@/store/useEventStore";
import { useTaskStore } from "@/store/useTaskStore";
import { EVENT_KINDS, TEAM_ZONES, toInstant, viewerZone } from "@/lib/events";
import { useFormat } from "@/lib/format";
import { normalizeUrl } from "@/lib/planner";
import type { EventKind, TeamEvent } from "@/types";

const field =
  "w-full rounded-xl bg-canvas px-4 py-2.5 text-sm text-ink outline-none placeholder:text-muted focus:ring-2 focus:ring-primary/40";
const caption = "mb-1.5 block text-xs font-medium text-muted";

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={caption}>
        {label}
      </label>
      {children}
    </div>
  );
}

/* The dashboard only stores the link: Google Meet creates the meeting in its own tab */
function MeetLink({
  value,
  onSave,
}: {
  value: string | undefined;
  onSave: (url: string | undefined) => void;
}) {
  const { t } = useTranslation();
  const [url, setUrl] = useState(value ?? "");
  const [invalid, setInvalid] = useState(false);

  /* Saved when it is complete, not on every key */
  const save = () => {
    const link = normalizeUrl(url);
    if (url.trim() && !link) {
      setInvalid(true);
      return;
    }
    setUrl(link ?? "");
    if (link !== value) onSave(link);
  };

  const button =
    "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium hover:brightness-95";

  return (
    <div>
      <label htmlFor="event-meet" className={caption}>
        {t("events.fieldMeet")}
      </label>
      <input
        id="event-meet"
        inputMode="url"
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          setInvalid(false);
        }}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === "Escape") save(); // Escape closes the panel
        }}
        aria-invalid={invalid}
        placeholder="https://meet.google.com/..."
        className={field}
      />
      {invalid && (
        <p role="alert" className="mt-1.5 text-sm text-danger">
          {t("research.invalidUrl")}
        </p>
      )}
      <div className="mt-2">
        {value ? (
          <a
            href={value}
            target="_blank"
            rel="noreferrer"
            className={clsx(button, "bg-primary text-white")}
          >
            <Video className="h-4 w-4" />
            {t("events.join")}
          </a>
        ) : (
          <>
            <a
              href="https://meet.google.com/new"
              target="_blank"
              rel="noreferrer"
              className={clsx(button, "bg-canvas")}
            >
              <ExternalLink className="h-4 w-4" />
              {t("events.createMeet")}
            </a>
            <p className="mt-1.5 text-xs text-muted">{t("events.meetHint")}</p>
          </>
        )}
      </div>
    </div>
  );
}

function PanelBody({
  event,
  seriesDate,
  onClose,
}: {
  event: TeamEvent;
  seriesDate: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { date, locale } = useFormat();
  const accounts = useAccountStore((s) => s.accounts);
  const members = useTaskStore((s) => s.members);
  const updateEvent = useEventStore((s) => s.updateEvent);
  const removeEvent = useEventStore((s) => s.removeEvent);
  const [confirming, setConfirming] = useState(false);
  const patch = (p: Partial<TeamEvent>) => updateEvent(event.id, p);

  const zones = [...new Set([...TEAM_ZONES, viewerZone(), event.timeZone])];
  const zoneName = (zone: string) =>
    TEAM_ZONES.includes(zone) ? t(`events.zones.${zone}`) : zone.replace(/_/g, " ");

  /* "Spain 10:00 · Philippines 17:00", for the date that was opened */
  const start = event.start && toInstant(seriesDate, event.start, event.timeZone);
  const clocks =
    start &&
    TEAM_ZONES.map((timeZone) => {
      const time = new Intl.DateTimeFormat(locale, {
        timeZone,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(start);
      return `${zoneName(timeZone)}: ${time}`;
    }).join(" · ");

  const attendees = event.attendeeIds.filter((id) => members.some((m) => m.id === id));

  return (
    <div className="space-y-5">
      <Field label={t("events.fieldTitle")} id="event-title">
        <input
          id="event-title"
          value={event.title}
          onChange={(e) => patch({ title: e.target.value })}
          className={field}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("events.fieldKind")} id="event-kind">
          <select
            id="event-kind"
            value={event.kind}
            onChange={(e) => patch({ kind: e.target.value as EventKind })}
            className={clsx(field, "cursor-pointer")}
          >
            {EVENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`events.kind.${k}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("tasks.fieldClient")} id="event-client">
          <select
            id="event-client"
            value={event.accountId ?? ""}
            onChange={(e) => patch({ accountId: e.target.value || undefined })}
            className={clsx(field, "cursor-pointer")}
          >
            <option value="">{t("events.noClient")}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={t(event.weekly ? "events.fieldFirstDate" : "events.fieldDate")}
          id="event-date"
        >
          <input
            id="event-date"
            type="date"
            value={event.date}
            onChange={(e) => e.target.value && patch({ date: e.target.value, skipped: [] })}
            className={field}
          />
        </Field>
        <Field label={t("events.fieldZone")} id="event-zone">
          <select
            id="event-zone"
            value={event.timeZone}
            onChange={(e) => patch({ timeZone: e.target.value })}
            className={clsx(field, "cursor-pointer")}
          >
            {zones.map((zone) => (
              <option key={zone} value={zone}>
                {zoneName(zone)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("events.fieldStart")} id="event-start">
          <input
            id="event-start"
            type="time"
            value={event.start ?? ""}
            onChange={(e) =>
              patch(
                e.target.value ? { start: e.target.value } : { start: undefined, end: undefined },
              )
            }
            className={field}
          />
        </Field>
        <Field label={t("events.fieldEnd")} id="event-end">
          <input
            id="event-end"
            type="time"
            value={event.end ?? ""}
            disabled={!event.start}
            onChange={(e) => patch({ end: e.target.value || undefined })}
            className={clsx(field, "disabled:opacity-50")}
          />
        </Field>
      </div>
      <p className="text-xs text-muted">{clocks || t("events.allDayHint")}</p>

      <div className="space-y-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={event.weekly}
            onChange={() => patch({ weekly: !event.weekly, until: undefined, skipped: [] })}
            className="h-4 w-4 accent-primary"
          />
          {t("events.weekly")}
        </label>
        {event.weekly && (
          <>
            <Field label={t("events.fieldUntil")} id="event-until">
              <input
                id="event-until"
                type="date"
                min={event.date}
                value={event.until ?? ""}
                onChange={(e) => patch({ until: e.target.value || undefined })}
                className={field}
              />
            </Field>
            <button
              type="button"
              onClick={() => {
                patch({ skipped: [...event.skipped, seriesDate].sort() });
                onClose();
              }}
              className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              <CalendarX className="h-4 w-4" />
              {t("events.skip", { date: date(seriesDate) })}
            </button>
            {event.skipped.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                {t("events.skipped")}
                {event.skipped.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => patch({ skipped: event.skipped.filter((x) => x !== d) })}
                    aria-label={t("events.restore", { date: date(d) })}
                    title={t("events.restore", { date: date(d) })}
                    className="flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-ink hover:brightness-95"
                  >
                    {date(d)}
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {members.length > 0 && (
        <fieldset>
          <legend className={caption}>{t("events.fieldPeople")}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {members.map((m) => (
              <label key={m.id} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={attendees.includes(m.id)}
                  onChange={() =>
                    patch({
                      attendeeIds: attendees.includes(m.id)
                        ? attendees.filter((id) => id !== m.id)
                        : [...attendees, m.id],
                    })
                  }
                  className="h-4 w-4 accent-primary"
                />
                {m.name}
              </label>
            ))}
          </div>
          {attendees.length === 0 && (
            <p className="mt-1.5 text-xs text-muted">{t("events.everyoneHint")}</p>
          )}
        </fieldset>
      )}

      <MeetLink value={event.meetUrl} onSave={(meetUrl) => patch({ meetUrl })} />

      <Field label={t("events.fieldLocation")} id="event-location">
        <input
          id="event-location"
          value={event.location}
          onChange={(e) => patch({ location: e.target.value })}
          className={field}
        />
      </Field>
      <Field label={t("events.fieldNotes")} id="event-notes">
        <textarea
          id="event-notes"
          rows={3}
          value={event.notes}
          onChange={(e) => patch({ notes: e.target.value })}
          placeholder={t("tasks.detailsPlaceholder")}
          className={clsx(field, "resize-y")}
        />
      </Field>

      <div className="border-t border-canvas pt-5">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="flex items-center gap-2 text-sm font-medium text-danger hover:underline"
        >
          <Trash2 className="h-4 w-4" />
          {t("events.delete")}
        </button>
        <ConfirmDialog
          open={confirming}
          title={t("events.delete")}
          message={t(event.weekly ? "events.confirmDeleteAll" : "events.confirmDelete")}
          confirmLabel={t("tasks.confirmYes")}
          onConfirm={() => {
            removeEvent(event.id);
            onClose();
          }}
          onCancel={() => setConfirming(false)}
        />
      </div>
    </div>
  );
}

export default function EventPanel({
  event,
  seriesDate,
  onClose,
}: {
  event: TeamEvent | null;
  seriesDate: string; // the date that was clicked, which matters when it repeats
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SidePanel open={event !== null} onClose={onClose} title={t("events.panelTitle")}>
      {event && (
        <PanelBody key={event.id} event={event} seriesDate={seriesDate} onClose={onClose} />
      )}
    </SidePanel>
  );
}
