import { useStored } from "./store";
import { uid } from "./utils";

export type Tab = "Overview" | "Focus" | "Goals" | "Flows" | "Meetings" | "Guidelines";

export type DailyTask = { id: string; text: string; time: string; done: boolean };
export type Goal = { id: string; text: string; tag: string; progress: number; done: boolean };
export type Note = { id: string; text: string; createdAt: string };
export type CalEvent = { id: string; title: string; date: string; time: string };
export type QuickLink = { id: string; name: string; url: string };
export type Settings = { name: string };

export type ActionItem = { id: string; task: string; owner: string; due: string; done: boolean };
export type Meeting = {
  id: string;
  name: string;
  date: string;
  time: string;
  location: string;
  chair: string;
  minuteTaker: string;
  attendees: string;
  apologies: string;
  objective: string;
  discussion: string;
  decisions: string;
  actions: ActionItem[];
  nextMeeting: string;
  notes: string;
  createdAt: string; // first submitted; the list is sorted by this
  updatedAt: string;
};

export type FocusTimer = { duration: number; endsAt: number | null; remaining: number };
export type FocusLog = { id: string; task: string; description: string; seconds: number; completedAt: string };
export type FocusDraft = { task: string; description: string; linkedTaskId: string };

const defaultNotes: Note[] = [
  { id: uid(), text: "Welcome to your work dashboard. Add notes above, edit them with the pencil (or double-click), and they save automatically.", createdAt: new Date().toISOString() },
];

export const useSettings = () => useStored<Settings>("settings", { name: "" });
export const useDailyTasks = () => useStored<DailyTask[]>("daily.tasks", []);
export const useGoals = () => useStored<Goal[]>("goals", []);
export const useNotes = () => useStored<Note[]>("notes", defaultNotes);
// Used only while Outlook is not connected.
export const useEvents = () => useStored<CalEvent[]>("events", []);
export const useLinks = () => useStored<QuickLink[]>("links", []);

export const useFocusTimer = () => useStored<FocusTimer>("focus.timer", { duration: 25 * 60, endsAt: null, remaining: 25 * 60 });
export const useFocusDraft = () => useStored<FocusDraft>("focus.draft", { task: "", description: "", linkedTaskId: "" });
export const useFocusLogs = () => useStored<FocusLog[]>("focus.logs", []);
export const useFocusFlash = () => useStored<string>("~focus.flash", "");

export const useMeetings = () => useStored<Meeting[]>("meetings", []);

export function timerRemaining(timer: FocusTimer, now = Date.now()) {
  return timer.endsAt ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : timer.remaining;
}

// Shown on the Overview, one every 5 hours. Kept to quotes whose wording and source are well documented.
export const quotes = [
  { text: "The impediment to action advances action. What stands in the way becomes the way.", by: "Marcus Aurelius, Meditations" },
  { text: "Waste no more time arguing about what a good man should be. Be one.", by: "Marcus Aurelius, Meditations" },
  { text: "We suffer more often in imagination than in reality.", by: "Seneca, Letters to Lucilius" },
  { text: "He who has a why to live can bear almost any how.", by: "Friedrich Nietzsche" },
  { text: "Everything can be taken from a man but one thing: the last of the human freedoms — to choose one's attitude in any given set of circumstances.", by: "Viktor Frankl, Man's Search for Meaning" },
  { text: "The credit belongs to the man who is actually in the arena, whose face is marred by dust and sweat and blood; who strives valiantly.", by: "Theodore Roosevelt" },
  { text: "Knowing is not enough; we must apply. Willing is not enough; we must do.", by: "Johann Wolfgang von Goethe" },
  { text: "The first principle is that you must not fool yourself — and you are the easiest person to fool.", by: "Richard Feynman" },
  { text: "We can only see a short distance ahead, but we can see plenty there that needs to be done.", by: "Alan Turing" },
  { text: "The best way to predict the future is to invent it.", by: "Alan Kay" },
  { text: "The future is already here — it's just not very evenly distributed.", by: "William Gibson" },
  { text: "Any sufficiently advanced technology is indistinguishable from magic.", by: "Arthur C. Clarke" },
  { text: "Simplicity is prerequisite for reliability.", by: "Edsger W. Dijkstra" },
  { text: "There is nothing so useless as doing efficiently that which should not be done at all.", by: "Peter Drucker" },
  { text: "The essence of strategy is choosing what not to do.", by: "Michael Porter" },
  { text: "Plans are worthless, but planning is everything.", by: "Dwight D. Eisenhower" },
  { text: "Your work is going to fill a large part of your life, and the only way to be truly satisfied is to do what you believe is great work.", by: "Steve Jobs" },
  { text: "Real artists ship.", by: "Steve Jobs" },
  { text: "Be so good they can't ignore you.", by: "Steve Martin" },
  { text: "Amateurs sit and wait for inspiration; the rest of us just get up and go to work.", by: "Stephen King, On Writing" },
  { text: "Hard choices, easy life. Easy choices, hard life.", by: "Jerzy Gregorek" },
  { text: "Pressure is a privilege.", by: "Billie Jean King" },
  { text: "The best way out is always through.", by: "Robert Frost" },
  { text: "A ship in harbor is safe, but that is not what ships are built for.", by: "John A. Shedd" },
  { text: "Man cannot discover new oceans unless he has the courage to lose sight of the shore.", by: "André Gide" },
  { text: "If you want to go fast, go alone. If you want to go far, go together.", by: "African proverb" },
  { text: "We must either wear out, or rust out, every one of us. My choice is to wear out.", by: "Theodore Roosevelt" },
];
