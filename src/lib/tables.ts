import type { ActionItem, CalEvent, DailyTask, FocusLog, Goal, Meeting, Note, QuickLink, Settings } from "./data";
import { FLOWS_KEY, normalizeDoc, serializeDoc, type Flow } from "./flows";
import { GOAL_STATUSES, type GoalRow } from "./goals";
import { asGuideApp, defaultChecklists, defaultShortcuts, type Checklist, type GuideLink, type Shortcut } from "./guides";
import { peekStored, setStored } from "./store";
import { TIMELINE_HIDDEN, TIMELINE_ITEMS, TIMELINE_ORDER, orderRows, type TimelineItem } from "./timeline";
import { pad, uid } from "./utils";

// How the dashboard maps onto the "Work Dashboard" folder in Google Drive.
// Every input list is a tab in the "Dashboard Data" sheet, the focus history is a tab in
// "Dashboard Logs", and notes live in the "Notes" doc. Columns are matched by header name,
// so reordering columns or adding extra ones in Sheets is safe.

export type FileRole = "data" | "logs";
export type Cell = string | number | boolean;
export type Table = {
  file: FileRole;
  sheet: string;
  headers: string[];
  keys: string[]; // local store keys this tab is built from
  rows: () => Cell[][];
  apply: (rows: string[][]) => void;
};

// ---------- Cell helpers (Sheets turns typed dates/times into serial numbers) ----------

export const cellText = (v: unknown) => (typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : v === null || v === undefined ? "" : String(v));
const n = (s: string) => {
  const parsed = parseFloat(s.replace(/[^0-9.eE-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};
const yes = (s: string) => /^(true|yes|y|1|x|✓|✔|done)$/i.test(s.trim());
const isSerial = (s: string) => /^\d+(\.\d+)?$/.test(s);
const fromSerial = (s: string) => new Date(Math.round((Number(s) - 25569) * 86400000));
function date(s: string) {
  if (isSerial(s) && Number(s) > 20000) {
    const d = fromSerial(s);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  return s.trim().slice(0, 10);
}
function time(s: string) {
  if (isSerial(s) && Number(s) < 1) {
    const mins = Math.round(Number(s) * 1440);
    return `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`;
  }
  const m = /^(\d{1,2}):(\d{2})/.exec(s.trim());
  return m ? `${pad(Number(m[1]))}:${m[2]}` : s.trim();
}
function dateTime(s: string) {
  if (isSerial(s) && Number(s) > 20000) {
    const d = fromSerial(s);
    return new Date(d.getTime() + d.getTimezoneOffset() * 60000).toISOString();
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

const get = <T,>(key: string, fallback: T) => peekStored<T>(key) ?? fallback;
const byDateDesc = <T extends Cell[]>(rows: T[]) => rows.sort((a, b) => String(b[0]).localeCompare(String(a[0])));

// ---------- Dashboard Data ----------

const settingsTable: Table = {
  file: "data",
  sheet: "Settings",
  headers: ["Setting", "Value"],
  keys: ["settings"],
  rows: () => [["Name", get<Settings>("settings", { name: "" }).name]],
  apply: (rows) => {
    const name = rows.find((r) => r[0].trim().toLowerCase() === "name")?.[1];
    if (name !== undefined) setStored<Settings>("settings", (s) => ({ ...s, name }), { name: "" });
  },
};

// A plain list keyed by an ID column; rows added in Sheets without an ID get one.
function listTable<T extends { id: string }>(file: FileRole, sheet: string, key: string, columns: [string, (item: T) => Cell, (s: string) => Partial<T>][], fallback: T[] = []): Table {
  return {
    file,
    sheet,
    headers: ["ID", ...columns.map(([h]) => h)],
    keys: [key],
    rows: () => get<T[]>(key, fallback).map((item) => [item.id, ...columns.map(([, out]) => out(item))]),
    apply: (rows) => {
      const items = rows
        .filter((r) => r.slice(1).some((c) => c.trim()))
        .map((r) => Object.assign({ id: r[0].trim() || uid() }, ...columns.map(([, , parse], i) => parse(r[i + 1] ?? ""))) as T);
      setStored(key, items);
    },
  };
}

const tasksTable = listTable<DailyTask>("data", "Daily Tasks", "daily.tasks", [
  ["Task", (t) => t.text, (s) => ({ text: s })],
  ["Time", (t) => t.time, (s) => ({ time: time(s) })],
  ["Done", (t) => t.done, (s) => ({ done: yes(s) })],
]);

const goalsTable = listTable<Goal>("data", "Goals", "goals", [
  ["Goal", (g) => g.text, (s) => ({ text: s })],
  ["Tag", (g) => g.tag, (s) => ({ tag: s })],
  ["Progress %", (g) => g.progress, (s) => ({ progress: Math.max(0, Math.min(100, Math.round(n(s) <= 1 && s.includes(".") ? n(s) * 100 : n(s)))) })],
  ["Done", (g) => g.done, (s) => ({ done: yes(s) })],
]);

const eventsTable = listTable<CalEvent>("data", "Calendar Events", "events", [
  ["Date", (e) => e.date, (s) => ({ date: date(s) })],
  ["Time", (e) => e.time, (s) => ({ time: time(s) })],
  ["Title", (e) => e.title, (s) => ({ title: s })],
]);

const linksTable = listTable<QuickLink>("data", "Links", "links", [
  ["Name", (l) => l.name, (s) => ({ name: s.trim() })],
  ["URL", (l) => l.url, (s) => ({ url: s.trim() })],
]);

// Guidelines & Shortcuts
const shortcutsTable = listTable<Shortcut>("data", "Shortcuts", "guide.shortcuts", [
  ["App", (r) => r.app, (s) => ({ app: asGuideApp(s) })],
  ["Task", (r) => r.task, (s) => ({ task: s })],
  ["Shortcut", (r) => r.keys, (s) => ({ keys: s })],
  ["Description", (r) => r.description, (s) => ({ description: s })],
], defaultShortcuts);

const guideLinksTable = listTable<GuideLink>("data", "Guide Links", "guide.links", [
  ["App", (l) => l.app, (s) => ({ app: asGuideApp(s) })],
  ["Name", (l) => l.name, (s) => ({ name: s.trim() })],
  ["URL", (l) => l.url, (s) => ({ url: s.trim() })],
]);

// One row per checklist item; a checklist with no items keeps a row with an empty item.
const checklistsTable: Table = {
  file: "data",
  sheet: "Checklists",
  headers: ["Checklist ID", "App", "Checklist", "Item ID", "Item", "Done"],
  keys: ["guide.checklists"],
  rows: () =>
    get<Checklist[]>("guide.checklists", defaultChecklists).flatMap((c) =>
      c.items.length ? c.items.map((item): Cell[] => [c.id, c.app, c.title, item.id, item.text, item.done]) : [[c.id, c.app, c.title, "", "", false]],
    ),
  apply: (rows) => {
    const lists: Checklist[] = [];
    for (const r of rows) {
      const [cid = "", app = "", title = "", iid = "", text = "", done = ""] = r;
      if (!title.trim() && !text.trim()) continue;
      const id = cid.trim() || `${app.trim()}|${title.trim()}`;
      let list = lists.find((l) => l.id === id);
      if (!list) lists.push((list = { id, app: asGuideApp(app), title: title.trim() || "Checklist", items: [] }));
      if (text.trim()) list.items.push({ id: iid.trim() || uid(), text: text.trim(), done: yes(done) });
    }
    // Rows typed in Sheets without a checklist ID were grouped by app and name; give them a real ID.
    setStored<Checklist[]>("guide.checklists", lists.map((l) => (l.id.includes("|") ? { ...l, id: uid() } : l)));
  },
};

// Goals tab
const goalPlanTable = listTable<GoalRow>("data", "Goal Plan", "goals.table", [
  ["Type", (g) => g.type, (s) => ({ type: s })],
  ["Goal", (g) => g.skill, (s) => ({ skill: s })],
  ["Description", (g) => g.description, (s) => ({ description: s })],
  ["Comments", (g) => g.comments, (s) => ({ comments: s })],
  ["Start Date", (g) => g.start ?? "", (s) => ({ start: s.trim() ? date(s) : "" })],
  ["End Date", (g) => g.end ?? "", (s) => ({ end: s.trim() ? date(s) : "" })],
  ["Status", (g) => g.status, (s) => ({ status: GOAL_STATUSES.find((x) => x.toLowerCase() === s.trim().toLowerCase()) ?? "Not Started" })],
]);

// Timeline rows in their on-screen order. "Goal" rows mirror the Goal Plan tab (edit those there);
// "Item" rows exist only on the timeline. Reorder rows here to reorder the timeline.
const timelineTable: Table = {
  file: "data",
  sheet: "Timeline",
  headers: ["ID", "Kind", "Title", "Start Date", "End Date", "Status", "Notes", "Hidden"],
  keys: [TIMELINE_ITEMS, TIMELINE_ORDER, TIMELINE_HIDDEN, "goals.table"],
  rows: () => {
    const hidden = new Set(get<string[]>(TIMELINE_HIDDEN, []));
    return orderRows(get<string[]>(TIMELINE_ORDER, []), get<GoalRow[]>("goals.table", []), get<TimelineItem[]>(TIMELINE_ITEMS, []))
      .map((r) => [r.id, r.kind === "goal" ? "Goal" : "Item", r.title, r.start, r.end, r.status, r.notes, r.kind === "goal" && hidden.has(r.id)]);
  },
  apply: (rows) => {
    const list = rows.filter((r) => r[0]?.trim() || r[2]?.trim());
    if (!list.length) return; // an empty or brand-new tab never wipes this device's timeline
    const withIds = list.map((r) => [r[0].trim() || uid(), ...r.slice(1)]);
    setStored<TimelineItem[]>(TIMELINE_ITEMS, withIds.filter((r) => !/^goal$/i.test((r[1] ?? "").trim())).map((r) => ({
      id: r[0], title: r[2] ?? "", start: r[3]?.trim() ? date(r[3]) : "", end: r[4]?.trim() ? date(r[4]) : "",
      status: GOAL_STATUSES.find((x) => x.toLowerCase() === (r[5] ?? "").trim().toLowerCase()) ?? "Not Started", notes: r[6] ?? "",
    })));
    setStored<string[]>(TIMELINE_ORDER, withIds.map((r) => r[0]));
    setStored<string[]>(TIMELINE_HIDDEN, withIds.filter((r) => yes(r[7] ?? "")).map((r) => r[0]));
  },
};

// Each flow is one row; its shapes and connectors are JSON spread over a few "Data" cells
// (Sheets caps a cell at 50,000 characters). Edit flows in the dashboard, not in Sheets.
const FLOW_CHUNK = 45000;
const FLOW_CHUNKS = 8;
const flowDataHeaders = Array.from({ length: FLOW_CHUNKS }, (_, i) => (i ? `Data ${i + 1}` : "Data"));
export const FLOW_MAX_CHARS = FLOW_CHUNK * FLOW_CHUNKS;
const flowsTable: Table = {
  file: "data",
  sheet: "Flows",
  headers: ["ID", "Name", "Status", "Description", "Shapes", "Connectors", "Created At", "Updated At", ...flowDataHeaders],
  keys: [FLOWS_KEY],
  rows: () => get<Flow[]>(FLOWS_KEY, []).map((f) => {
    const json = serializeDoc(f);
    const chunks = Array.from({ length: FLOW_CHUNKS }, (_, i) => json.slice(i * FLOW_CHUNK, (i + 1) * FLOW_CHUNK));
    return [f.id, f.name, f.status === "archived" ? "Archived" : "Active", f.description, f.nodes.length, f.edges.length, f.createdAt, f.updatedAt, ...chunks];
  }),
  apply: (rows) => {
    const local = get<Flow[]>(FLOWS_KEY, []);
    setStored<Flow[]>(FLOWS_KEY, rows.filter((r) => r[0]?.trim() || r[1]?.trim()).map((r) => {
      const id = r[0].trim() || uid();
      const prev = local.find((f) => f.id === id);
      let doc = prev ? { nodes: prev.nodes, edges: prev.edges } : { nodes: [], edges: [] };
      try {
        const json = r.slice(8, 8 + FLOW_CHUNKS).join("");
        if (json.trim()) doc = normalizeDoc(JSON.parse(json));
      } catch {
        // Unreadable data (edited by hand): keep this device's copy of the drawing.
      }
      const now = new Date().toISOString();
      return {
        id, name: (r[1] ?? "").trim() || "Untitled flow", description: r[3] ?? "",
        status: /^archiv/i.test((r[2] ?? "").trim()) ? "archived" : "active",
        createdAt: r[6]?.trim() ? dateTime(r[6]) : prev?.createdAt ?? now,
        updatedAt: r[7]?.trim() ? dateTime(r[7]) : prev?.updatedAt ?? now,
        ...doc,
      };
    }));
  },
};

// ---------- Dashboard Logs ----------

const focusTable: Table = {
  file: "logs",
  sheet: "Focus Sessions",
  headers: ["Completed At", "Task", "Description", "Minutes", "ID"],
  keys: ["focus.logs"],
  rows: () => byDateDesc(get<FocusLog[]>("focus.logs", []).map((l) => [l.completedAt, l.task, l.description, Math.round((l.seconds / 60) * 100) / 100, l.id])),
  apply: (rows) =>
    setStored<FocusLog[]>(
      "focus.logs",
      rows
        .filter((r) => r[0]?.trim())
        .map((r) => ({ completedAt: dateTime(r[0]), task: r[1] ?? "", description: r[2] ?? "", seconds: Math.round(n(r[3] ?? "") * 60), id: r[4]?.trim() || uid() }))
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt)),
    ),
};

// Action items sit in one cell, one per line: "[x] Task | Owner | Due".
const actionLine = (a: ActionItem) => `[${a.done ? "x" : " "}] ${[a.task, a.owner, a.due].join(" | ").replace(/( \| )+$/, "")}`;
function parseActions(cell: string): ActionItem[] {
  return cell.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const m = /^\[([ xX✓]?)\]\s*/.exec(line);
    const [task = "", owner = "", due = ""] = line.slice(m ? m[0].length : 0).split("|").map((p) => p.trim());
    return { id: uid(), task, owner, due: due ? date(due) : "", done: !!m && m[1].trim() !== "" };
  }).filter((a) => a.task);
}

const meetingsTable: Table = {
  file: "logs",
  sheet: "Meeting Minutes",
  headers: ["Created At", "Meeting", "Date", "Time", "Location", "Chair", "Minute Taker", "Attendees", "Apologies", "Objective", "Discussion", "Decisions", "Action Items", "Next Meeting", "Notes", "Updated At", "ID"],
  keys: ["meetings"],
  rows: () =>
    byDateDesc(get<Meeting[]>("meetings", []).map((m) => [m.createdAt, m.name, m.date, m.time, m.location, m.chair, m.minuteTaker, m.attendees, m.apologies, m.objective, m.discussion, m.decisions, m.actions.map(actionLine).join("\n"), m.nextMeeting, m.notes, m.updatedAt, m.id])),
  apply: (rows) => {
    const local = get<Meeting[]>("meetings", []);
    setStored<Meeting[]>(
      "meetings",
      rows
        .filter((r) => r[1]?.trim())
        .map((r) => {
          const id = r[16]?.trim() || uid();
          const actions = parseActions(r[12] ?? "");
          // Keep this device's action IDs where the text still matches, so open editors don't jump.
          const old = local.find((m) => m.id === id)?.actions ?? [];
          actions.forEach((a, i) => {
            if (old[i]?.task === a.task) a.id = old[i].id;
          });
          const createdAt = dateTime(r[0] ?? "");
          return {
            id, createdAt, name: r[1].trim(), date: r[2] ? date(r[2]) : "", time: r[3] ? time(r[3]) : "", location: r[4] ?? "", chair: r[5] ?? "", minuteTaker: r[6] ?? "",
            attendees: r[7] ?? "", apologies: r[8] ?? "", objective: r[9] ?? "", discussion: r[10] ?? "", decisions: r[11] ?? "", actions,
            nextMeeting: r[13] ? date(r[13]) : "", notes: r[14] ?? "", updatedAt: r[15]?.trim() ? dateTime(r[15]) : createdAt,
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  },
};

export const TABLES: Table[] = [settingsTable, linksTable, tasksTable, goalsTable, goalPlanTable, timelineTable, eventsTable, flowsTable, shortcutsTable, checklistsTable, guideLinksTable, focusTable, meetingsTable];

// ---------- Notes doc ----------
// Each note starts with a heading line "— 2026-10-18 10:21 —"; anything above the first one is ignored.

const NOTE_HEAD = /^[—–-]+\s*(\d{4}-\d{2}-\d{2})(?:[ T,]+(\d{1,2}:\d{2}))?\s*[—–-]+$/;
const stamp = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const noteRows = (): string[][] => get<Note[]>("notes", []).map((note) => [stamp(note.createdAt), note.text.trim()]);

export function notesHtml() {
  const body = get<Note[]>("notes", [])
    .map((note) => `<p><b>— ${stamp(note.createdAt)} —</b></p>${note.text.trim().split("\n").map((line) => `<p>${escapeHtml(line) || "&nbsp;"}</p>`).join("")}<p></p>`)
    .join("");
  return `<html><body><h1>Notes</h1><p><i>Kept in sync with your work dashboard. Start a new note with a line like “— 2026-10-18 09:30 —”; it appears on the dashboard at the next sync.</i></p><p></p>${body}</body></html>`;
}

export function parseNotes(text: string): string[][] {
  const rows: string[][] = [];
  let current: { head: string; lines: string[] } | null = null;
  const close = () => {
    if (current) rows.push([current.head, current.lines.join("\n").replace(/ /g, " ").trim()]);
  };
  for (const raw of text.replace(/^﻿/, "").split(/\r?\n/)) {
    const m = NOTE_HEAD.exec(raw.trim());
    if (m) {
      close();
      current = { head: `${m[1]} ${m[2] ? time(m[2]) : "00:00"}`, lines: [] };
    } else if (current) current.lines.push(raw);
  }
  close();
  return rows.filter((r) => r[1]);
}

export function applyNotes(rows: string[][]) {
  const local = get<Note[]>("notes", []);
  setStored<Note[]>(
    "notes",
    rows.map(([head, text]) => {
      const same = local.find((note) => stamp(note.createdAt) === head && note.text.trim() === text);
      if (same) return same;
      const [d, t] = head.split(" ");
      const [y, mo, da] = d.split("-").map(Number);
      const [h, mi] = (t ?? "00:00").split(":").map(Number);
      return { id: uid(), text, createdAt: new Date(y, mo - 1, da, h, mi).toISOString() };
    }),
  );
}
