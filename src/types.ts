export interface Question {
  id: string;
  title: string;
  category: "JS Functions" | "UI Coding" | "System Design" | "Quiz" | "Algorithmic Coding";
  difficulty: "Easy" | "Medium" | "Hard";
  description: string;
}

export interface UserProgress {
  status: "Not Started" | "In Progress" | "Done";
  notes: string;
}

export type ProgressMap = Record<string, UserProgress>;
