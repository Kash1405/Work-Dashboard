import { useStored } from "./store";

// The Goals tab's plan: projects, skills, certifications and career goals with dates and a status.
// Stored under "goals.table" (synced to the "Goal Plan" tab of Dashboard Data). The Overview's
// quick "Overall Goals" checklist is a separate, lighter list ("goals").
export type GoalStatus = "Not Started" | "In Progress" | "Done" | "On Hold" | "Overdue";
export type GoalRow = { id: string; type: string; skill: string; description: string; comments: string; status: GoalStatus; start?: string; end?: string };

export const GOAL_STATUSES: GoalStatus[] = ["Not Started", "In Progress", "Done", "On Hold", "Overdue"];
export const GOAL_TYPES = ["Project", "Skill", "Certification", "Career Goal", "Client", "Thought Leadership"];

export const useGoalTable = () => useStored<GoalRow[]>("goals.table", []);

// Past its end date and not finished.
export const isOverdue = (row: GoalRow, today: string) => row.status === "Overdue" || (!!row.end && row.end < today && row.status !== "Done");
