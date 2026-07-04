// @ts-nocheck
import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  BookOpen,
  Search,
  CheckCircle2,
  Circle,
  Clock,
  Sparkles,
  Database,
  ArrowUpDown,
  X,
  ChevronRight,
  ChevronLeft,
  Flame,
  Calendar,
  Layers,
  Award,
  ChevronDown,
  ChevronUp,
  FileText,
  Trash2,
  Undo2,
  Copy,
  Check,
  CheckCircle,
  HelpCircle,
  LayoutGrid,
  Menu,
  FileJson,
  Eye,
  EyeOff,
  Play
} from "lucide-react";
import confetti from "canvas-confetti";
import { initialQuestions } from "./data/questions";
import { Question, UserProgress, ProgressMap } from "./types";
import { MarkdownRenderer } from "./components/MarkdownRenderer";
import { ImportExportModal } from "./components/ImportExportModal";

function shuffleArray<T>(items: T[]): T[] {
  const shuffled = [...items];

  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

function buildDefaultQuestionOrder(items: Question[]) {
  const groupedQuestions = {
    Easy: [] as Question[],
    Medium: [] as Question[],
    Hard: [] as Question[],
  };

  items.forEach((item) => {
    if (item.difficulty === "Easy") {
      groupedQuestions.Easy.push(item);
    } else if (item.difficulty === "Medium") {
      groupedQuestions.Medium.push(item);
    } else {
      groupedQuestions.Hard.push(item);
    }
  });

  return [
    ...shuffleArray(groupedQuestions.Easy),
    ...shuffleArray(groupedQuestions.Medium),
    ...shuffleArray(groupedQuestions.Hard),
  ].map((item) => item.id);
}

export default function App() {
  // --- STATE ---
  const [questions, setQuestions] = useState<Question[]>(() => {
    try {
      const saved = localStorage.getItem("fe_interview_questions");
      if (saved) {
        const parsedSaved = JSON.parse(saved) as Question[];
        const savedMap = new Map(parsedSaved.map((q) => [q.id, q]));
        const updatedQuestionsList = [...parsedSaved];
        const savedIds = new Set(parsedSaved.map((q) => q.id));
        
        let hasChanges = false;
        initialQuestions.forEach((initQ) => {
          if (!savedIds.has(initQ.id)) {
            updatedQuestionsList.push(initQ);
            hasChanges = true;
          } else {
            const savedQ = savedMap.get(initQ.id);
            if (
              savedQ &&
              (savedQ.description !== initQ.description ||
                savedQ.title !== initQ.title ||
                savedQ.category !== initQ.category ||
                savedQ.difficulty !== initQ.difficulty)
            ) {
              savedQ.title = initQ.title;
              savedQ.description = initQ.description;
              savedQ.category = initQ.category;
              savedQ.difficulty = initQ.difficulty;
              hasChanges = true;
            }
          }
        });

        return updatedQuestionsList;
      }
    } catch (e) {
      console.error("Error parsing saved questions from local storage", e);
    }
    return initialQuestions;
  });

  const [progress, setProgress] = useState<ProgressMap>(() => {
    try {
      const saved = localStorage.getItem("fe_interview_progress");
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error("Error parsing saved progress from local storage", e);
    }
    return {};
  });

  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("All");
  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [defaultQuestionOrder, setDefaultQuestionOrder] = useState<string[]>(() => buildDefaultQuestionOrder(initialQuestions));
  
  // Sorting state
  const [sortBy, setSortBy] = useState<"id" | "title" | "difficulty" | "status">("id");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // UI state
  const [showDashboard, setShowDashboard] = useState(false);
  const [isDataModalOpen, setIsDataModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notesSaving, setNotesSaving] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);

  const notesTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setDefaultQuestionOrder((currentOrder) => {
      const currentIds = questions.map((question) => question.id);
      const hasAllIds = currentIds.every((id) => currentOrder.includes(id));
      const hasSameLength = currentOrder.length === currentIds.length;

      if (hasAllIds && hasSameLength) {
        return currentOrder;
      }

      return buildDefaultQuestionOrder(questions);
    });
  }, [questions]);

  // --- LOCAL STORAGE PERSISTENCE ---
  useEffect(() => {
    localStorage.setItem("fe_interview_questions", JSON.stringify(questions));
  }, [questions]);

  useEffect(() => {
    localStorage.setItem("fe_interview_progress", JSON.stringify(progress));
  }, [progress]);

  // --- STATS COMPUTATION ---
  const stats = useMemo(() => {
    const total = questions.length;
    let completed = 0;
    let inProgress = 0;
    let notStarted = 0;

    // Category breakdown
    const categoriesList = ["JS Functions", "UI Coding", "System Design", "Quiz", "Algorithmic Coding"] as const;
    const categoryStats = categoriesList.reduce((acc, cat) => {
      acc[cat] = { total: 0, done: 0 };
      return acc;
    }, {} as Record<string, { total: 0; done: 0 }>);

    // Difficulty breakdown
    const difficultiesList = ["Easy", "Medium", "Hard"] as const;
    const difficultyStats = difficultiesList.reduce((acc, diff) => {
      acc[diff] = { total: 0, done: 0 };
      return acc;
    }, {} as Record<string, { total: 0; done: 0 }>);

    questions.forEach((q) => {
      const qProgress = progress[q.id] || { status: "Not Started", notes: "" };
      const status = qProgress.status || "Not Started";

      if (status === "Done") completed++;
      else if (status === "In Progress") inProgress++;
      else notStarted++;

      if (categoryStats[q.category]) {
        categoryStats[q.category].total++;
        if (status === "Done") categoryStats[q.category].done++;
      }

      if (difficultyStats[q.difficulty]) {
        difficultyStats[q.difficulty].total++;
        if (status === "Done") difficultyStats[q.difficulty].done++;
      }
    });

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      inProgress,
      notStarted,
      completionRate,
      categoryStats,
      difficultyStats,
    };
  }, [questions, progress]);

  // --- FILTERING AND SORTING ---
  const filteredQuestions = useMemo(() => {
    let result = [...questions];

    // Search query filter (matches ID, Title, Category, or Description keyword)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (item) =>
          item.id.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
      );
    }

    // Category Filter
    if (selectedCategory !== "All") {
      result = result.filter((item) => item.category === selectedCategory);
    }

    // Difficulty Filter
    if (selectedDifficulty !== "All") {
      result = result.filter((item) => item.difficulty === selectedDifficulty);
    }

    // Status Filter
    if (selectedStatus !== "All") {
      result = result.filter((item) => {
        const itemProgress = progress[item.id] || { status: "Not Started", notes: "" };
        const status = itemProgress.status || "Not Started";
        return status === selectedStatus;
      });
    }

    const isAllFiltersActive =
      selectedCategory === "All" &&
      selectedDifficulty === "All" &&
      selectedStatus === "All" &&
      !searchQuery.trim();

    if (isAllFiltersActive) {
      const orderedQuestions = defaultQuestionOrder
        .map((id) => result.find((item) => item.id === id))
        .filter((item): item is Question => Boolean(item));

      const remainingQuestions = result.filter((item) => !defaultQuestionOrder.includes(item.id));

      return [...orderedQuestions, ...remainingQuestions];
    }

    // Sorting
    const difficultyWeight = { Easy: 1, Medium: 2, Hard: 3 };
    const statusWeight = { "Not Started": 1, "In Progress": 2, Done: 3 };

    result.sort((a, b) => {
      let comparison = 0;

      if (sortBy === "id") {
        comparison = a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: "base" });
      } else if (sortBy === "title") {
        comparison = a.title.localeCompare(b.title);
      } else if (sortBy === "difficulty") {
        comparison = difficultyWeight[a.difficulty] - difficultyWeight[b.difficulty];
      } else if (sortBy === "status") {
        const statusA = progress[a.id]?.status || "Not Started";
        const statusB = progress[b.id]?.status || "Not Started";
        comparison = statusWeight[statusA] - statusWeight[statusB];
      }

      return sortOrder === "asc" ? comparison : -comparison;
    });

    return result;
  }, [questions, progress, searchQuery, selectedCategory, selectedDifficulty, selectedStatus, sortBy, sortOrder, defaultQuestionOrder]);

  // Active question currently open in details panel
  const activeQuestion = useMemo(() => {
    if (!selectedQuestionId) return null;
    return questions.find((q) => q.id === selectedQuestionId) || null;
  }, [selectedQuestionId, questions]);

  // Current progress info for active question
  const activeQuestionProgress = useMemo(() => {
    if (!selectedQuestionId) return { status: "Not Started", notes: "" } as UserProgress;
    return progress[selectedQuestionId] || { status: "Not Started", notes: "" };
  }, [selectedQuestionId, progress]);

  // --- ACTIONS ---
  const handleUpdateStatus = (id: string, newStatus: "Not Started" | "In Progress" | "Done") => {
    // Confetti celebration if set to Done from within the detail panel
    if (newStatus === "Done" && id === selectedQuestionId) {
      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#6366f1", "#10b981", "#3b82f6", "#a855f7", "#fbbf24"],
          disableForReducedMotion: true
        });
      } catch (e) {
        console.error("Confetti failed to fire", e);
      }
    }

    setProgress((prev) => {
      const current = prev[id] || { status: "Not Started", notes: "" };
      return {
        ...prev,
        [id]: {
          ...current,
          status: newStatus,
        },
      };
    });
    setLastSavedTime(new Date().toLocaleTimeString());
  };

  const handleResumePractice = () => {
  const inProgress = questions.find(
    (q) => progress[q.id]?.status === "In Progress"
  );

  const notStarted = questions.find(
    (q) => !progress[q.id] || progress[q.id]?.status === "Not Started"
  );

  const next = inProgress || notStarted || questions[0];

  if (next) {
    setSelectedQuestionId(next.id);
  }
};

  const handleUpdateNotes = (id: string, newNotes: string) => {
    setNotesSaving(true);
    setProgress((prev) => {
      const current = prev[id] || { status: "Not Started", notes: "" };
      return {
        ...prev,
        [id]: {
          ...current,
          notes: newNotes,
        },
      };
    });

    // Simulate standard autosave feedback
    if (notesTimeoutRef.current) clearTimeout(notesTimeoutRef.current);
    notesTimeoutRef.current = setTimeout(() => {
      setNotesSaving(false);
      setLastSavedTime(new Date().toLocaleTimeString());
    }, 600);
  };

  // Next and Previous sequential navigation through active filtered results
  const handleNavigateQuestion = (direction: "next" | "prev") => {
    if (!selectedQuestionId || filteredQuestions.length === 0) return;
    const currentIndex = filteredQuestions.findIndex((q) => q.id === selectedQuestionId);
    if (currentIndex === -1) return;

    let nextIndex = currentIndex;
    if (direction === "next") {
      nextIndex = (currentIndex + 1) % filteredQuestions.length;
    } else {
      nextIndex = (currentIndex - 1 + filteredQuestions.length) % filteredQuestions.length;
    }

    setSelectedQuestionId(filteredQuestions[nextIndex].id);
  };

  // Import-export handlers
  const handleImportQuestions = (newQuestions: Question[]) => {
    setQuestions(newQuestions);
    setSelectedQuestionId(null);
  };

  const handleImportProgress = (newProgress: ProgressMap) => {
    setProgress((prev) => ({
      ...prev,
      ...newProgress,
    }));
  };

  const handleResetAll = () => {
    setProgress({});
    setQuestions(initialQuestions);
    setSelectedQuestionId(null);
    localStorage.removeItem("fe_interview_progress");
    localStorage.removeItem("fe_interview_questions");
  };

  const handleSort = (column: "id" | "title" | "difficulty" | "status") => {
    if (sortBy === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortOrder("asc");
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-slate-300 flex flex-col font-sans selection:bg-indigo-600 selection:text-white">
      {/* --- HEADER --- */}
      <header className="flex items-center justify-between px-4 sm:px-8 py-2 bg-[#111114] border-b border-zinc-800/80 sticky top-0 z-40 shadow-md shadow-zinc-950/10 h-[60px]">
        <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-3 relative">
          
          {/* Left Section: App brand title and v2 badge */}
          <div className="flex items-center gap-2.5">
            <div>
              <h1 className="text-sm sm:text-base md:text-lg font-bold text-white tracking-tight flex items-center gap-1.5 leading-none">
                Grindstone.dev
              </h1>
            </div>
          </div>

          {/* Center Section: Compact circular progress ring (Donut Chart) - Focal Point */}
          <div className="flex items-center justify-center">
            <div className="flex items-center gap-2.5 bg-zinc-950/40 px-3 py-1 rounded-lg border border-zinc-800/50 select-none">
              <div className="relative w-8 h-8 flex items-center justify-center shrink-0">
                <svg className="w-full h-full transform -rotate-90">
                  <circle
                    cx="16"
                    cy="16"
                    r="13"
                    className="text-zinc-850"
                    strokeWidth="3"
                    stroke="currentColor"
                    fill="transparent"
                  />
                  <circle
                    cx="16"
                    cy="16"
                    r="13"
                    className="text-emerald-500 transition-all duration-500 ease-out"
                    strokeWidth="3"
                    strokeDasharray={2 * Math.PI * 13}
                    strokeDashoffset={2 * Math.PI * 13 * (1 - stats.completionRate / 100)}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                  />
                </svg>
                <span className="absolute text-[8px] font-bold text-white font-mono">{stats.completionRate}%</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[8px] uppercase tracking-widest text-zinc-500 font-extrabold leading-none mb-0.5">Progress</span>
                <span className="text-xs font-mono font-semibold text-emerald-400 leading-none">
                  {stats.completed}<span className="text-zinc-500">/{stats.total}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Right Section: Desktop toolbar & saving indicators */}
          <div className="hidden md:flex items-center gap-3">
            {lastSavedTime && (
              <span className="text-[10px] text-zinc-500 font-mono inline-flex items-center gap-1.5 bg-zinc-900/30 px-2 py-1 rounded border border-zinc-800/40">
                <span className={`w-1.5 h-1.5 rounded-full ${notesSaving ? "bg-amber-400 animate-ping" : "bg-emerald-500 animate-pulse"}`}></span>
                Saved: {lastSavedTime}
              </span>
            )}

            {/* Recessed Pill Container grouping toolbar controls */}
            <div className="bg-[#09090b] p-1 rounded-lg border border-zinc-800/80 flex items-center gap-1">
              <button
                onClick={() => setShowDashboard(!showDashboard)}
                className="px-2.5 py-1.5 bg-transparent hover:bg-zinc-900 text-xs text-zinc-400 hover:text-white rounded-md flex items-center gap-1.5 transition-all cursor-pointer"
                title="Toggle Stats View"
              >
                {showDashboard ? <EyeOff size={15} /> : <Eye size={15} />}
                <span>{showDashboard ? "Hide Stats" : "Show Stats"}</span>
              </button>

              <button
                onClick={() => setIsDataModalOpen(true)}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-xs text-white rounded-md font-semibold flex items-center gap-1.5 transition-all shadow-sm shadow-indigo-950/20 cursor-pointer"
              >
                <Database size={15} />
                <span>Data Manager</span>
              </button>
            </div>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden items-center">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-1.5 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800/80 rounded-lg text-zinc-400 hover:text-white transition-all cursor-pointer flex items-center justify-center"
              title="Toggle Menu"
            >
              <Menu size={18} />
            </button>
          </div>

          {isMobileMenuOpen && (
            <div className="fixed inset-0 z-50 md:hidden">
              <div
                className="absolute inset-0 bg-black/60"
                onClick={() => setIsMobileMenuOpen(false)}
              />
              <div className="absolute right-0 top-0 h-full w-[280px] bg-[#111114] border-l border-zinc-800 shadow-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-white font-semibold">Menu</h3>
                  <button
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-zinc-400 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>
                {lastSavedTime && (
                  <div className="px-3 py-2 border border-zinc-800 rounded-lg text-[10px] text-zinc-500 font-mono flex items-center gap-1.5 bg-zinc-900/50">
                    <span className={`w-1.5 h-1.5 rounded-full ${notesSaving ? "bg-amber-400 animate-ping" : "bg-emerald-500 animate-pulse"}`}></span>
                    <span>Saved: {lastSavedTime}</span>
                  </div>
                )}
                <button
                  onClick={() => {
                    setShowDashboard(!showDashboard);
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-sm text-zinc-200 rounded-lg flex items-center justify-center gap-2"
                >
                  {showDashboard ? <EyeOff size={15} /> : <Eye size={15} />}
                  {showDashboard ? "Hide Stats" : "Show Stats"}
                </button>
                <button
                  onClick={() => {
                    setIsDataModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-sm text-white rounded-lg flex items-center justify-center gap-2"
                >
                  <Database size={15} />
                  Data Manager
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* --- HERO / HEADING SECTION --- */}
      <section className="bg-[#09090b] pt-7 pb-4 px-4 sm:px-8 border-b border-zinc-900">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight">Preparation Overview</h2>
            <p className="text-sm text-zinc-400 mt-1">Track your journey to mastering front-end technical interviews.</p>
          </div>
          <button
            onClick={handleResumePractice}
            className="px-4.5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm rounded-lg flex items-center gap-2 shadow-lg shadow-indigo-950/40 cursor-pointer transition-all hover:translate-y-[-1px] active:translate-y-[0px] shrink-0 self-start md:self-center"
          >
            <Play size={15} fill="currentColor" />
            <span>Resume Practice</span>
          </button>
        </div>
      </section>

      {/* --- DASHBOARD SECTION (Collapsible) --- */}
      {showDashboard && (
        <section className="bg-[#0c0c0e] border-b border-zinc-800 py-6 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto space-y-6">
            
            {/* Category Progress Row */}
            <div>
              <span className="text-[10px] font-sans font-extrabold text-zinc-500 tracking-wider uppercase mb-3.5 block">Category Progress</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(["JS Functions", "UI Coding", "Algorithmic Coding"] as const).map((cat) => {
                  const cStat = stats.categoryStats[cat] || { total: 0, done: 0 };
                  const pct = cStat.total > 0 ? Math.round((cStat.done / cStat.total) * 100) : 0;
                  const isSelected = selectedCategory === cat;

                  // Custom mapping for metadata in the cards
                  const catConfig = {
                    "JS Functions": {
                      title: "JS Functions",
                      desc: "Closures, Prototypes, Async",
                      badge: "JS",
                      color: "text-indigo-450 bg-indigo-500/10 border-indigo-500/15"
                    },
                    "UI Coding": {
                      title: "UI Coding",
                      desc: "Components, CSS, React",
                      badge: "UI",
                      color: "text-sky-450 bg-sky-500/10 border-sky-500/15"
                    },
                    "Algorithmic Coding": {
                      title: "Algorithms & DS",
                      desc: "Trees, Graphs, Recursion",
                      badge: "ALG",
                      color: "text-rose-450 bg-rose-500/10 border-rose-500/15"
                    }
                  }[cat];
                  
                  return (
                    <div 
                      key={cat} 
                      onClick={() => setSelectedCategory(isSelected ? "All" : cat)}
                      className={`bg-[#111114]/50 p-4 rounded-xl border cursor-pointer transition-all hover:bg-zinc-900/40 hover:scale-[1.01] ${
                        isSelected ? "border-indigo-500 ring-1 ring-indigo-500/20" : "border-zinc-800"
                      }`}
                      title={`Filter by ${catConfig.title}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className={`text-[10px] font-extrabold font-mono px-2 py-0.5 rounded border ${catConfig.color}`}>
                          {catConfig.badge}
                        </span>
                        <span className={`text-xs font-bold font-mono ${pct >= 80 ? "text-emerald-400" : pct >= 40 ? "text-amber-400" : "text-rose-450"}`}>
                          {pct}%
                        </span>
                      </div>

                      <div className="space-y-0.5">
                        <h3 className="text-sm font-bold text-white tracking-tight">{catConfig.title}</h3>
                        <p className="text-[11px] text-zinc-500 font-medium leading-none pb-2">{catConfig.desc}</p>
                      </div>

                      <div className="flex justify-between items-center text-[10px] text-zinc-400 font-mono mb-1.5 pt-1.5 border-t border-zinc-850">
                        <span>Completed</span>
                        <span className="text-zinc-200">{cStat.done} / {cStat.total}</span>
                      </div>

                      <div className="w-full h-1 bg-zinc-850 rounded-full overflow-hidden">
                        <div className="h-full bg-indigo-500 transition-all duration-500" style={{ width: `${pct}%` }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Difficulty Focus Row */}
            <div>
              <span className="text-[10px] font-sans font-extrabold text-zinc-500 tracking-wider uppercase mb-3.5 block">Difficulty Focus</span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(["Easy", "Medium", "Hard"] as const).map((diff) => {
                  const dStat = stats.difficultyStats[diff] || { total: 0, done: 0 };
                  const pct = dStat.total > 0 ? Math.round((dStat.done / dStat.total) * 100) : 0;
                  const isSelected = selectedDifficulty === diff;
                  const diffColorClass = diff === "Easy" ? "text-emerald-450" : diff === "Medium" ? "text-amber-450" : "text-rose-450";
                  const diffBorderClass = diff === "Easy" ? "border-emerald-500/15" : diff === "Medium" ? "border-amber-500/15" : "border-rose-500/15";
                  const diffProgressClass = diff === "Easy" ? "text-emerald-500" : diff === "Medium" ? "text-amber-500" : "text-rose-500";

                  const diffMeta = {
                    "Easy": {
                      label: "EASY MASTERY",
                      desc: "Foundational concepts solid"
                    },
                    "Medium": {
                      label: "MEDIUM FOCUS",
                      desc: "Requires consistent practice"
                    },
                    "Hard": {
                      label: "HARD CHALLENGE",
                      desc: "Advanced system patterns"
                    }
                  }[diff];

                  const r = 16;
                  const strokeWidth = 3;
                  const circ = 2 * Math.PI * r;
                  const strokeDashoffset = circ * (1 - pct / 100);

                  return (
                    <div 
                      key={diff}
                      onClick={() => setSelectedDifficulty(isSelected ? "All" : diff)}
                      className={`p-4 rounded-xl border flex items-center justify-between gap-4 cursor-pointer transition-all hover:bg-zinc-900/40 hover:scale-[1.01] ${
                        isSelected 
                          ? "bg-[#111114]/50 border-indigo-500 ring-1 ring-indigo-500/20" 
                          : "bg-[#111114]/30 border-zinc-800"
                      }`}
                      title={`Filter ${diff} questions`}
                    >
                      <div className="space-y-1">
                        <span className={`text-[10px] font-extrabold tracking-wider block leading-none ${diffColorClass}`}>
                          {diffMeta.label}
                        </span>
                        
                        <div className="flex items-baseline gap-1.5 pt-0.5">
                          <span className="text-xl font-extrabold text-white font-mono leading-none">
                            {dStat.done}
                          </span>
                          <span className="text-xs text-zinc-500 font-medium font-mono leading-none">
                            /{dStat.total}
                          </span>
                        </div>

                        <p className="text-[11px] text-zinc-500 font-medium leading-none pt-0.5">
                          {diffMeta.desc}
                        </p>
                      </div>

                      {/* Right Section: Custom Circular Progress Chart */}
                      <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                        <svg className="w-full h-full transform -rotate-90">
                          <circle
                            cx="24"
                            cy="24"
                            r={r}
                            className="text-zinc-850"
                            strokeWidth={strokeWidth}
                            stroke="currentColor"
                            fill="transparent"
                          />
                          <circle
                            cx="24"
                            cy="24"
                            r={r}
                            className={`${diffProgressClass} transition-all duration-500 ease-out`}
                            strokeWidth={strokeWidth}
                            strokeDasharray={circ}
                            strokeDashoffset={strokeDashoffset}
                            strokeLinecap="round"
                            stroke="currentColor"
                            fill="transparent"
                          />
                        </svg>
                        <span className={`absolute text-[9px] font-bold font-mono ${diffColorClass}`}>{pct}%</span>
                      </div>

                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        </section>
      )}

      {/* --- FILTER CONTROL BAR --- */}
      <section className="bg-[#09090b] px-4 sm:px-8 py-5 border-b border-zinc-800 sticky top-[60px] z-30">
        <div className="max-w-7xl mx-auto space-y-4">
          
          {/* Main search and selectors layout */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            
            {/* Search Input */}
            <div className="relative flex-1 max-w-xl">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-zinc-500 pointer-events-none">
                <Search size={18} />
              </span>
              <div className="relative">
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search questions by ID, title, keywords, description..."
                  className="w-full bg-[#09090b] border border-zinc-800 text-zinc-100 rounded-lg px-10 py-2.5 text-sm placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
                />
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-zinc-500 pointer-events-none">
                  <Search size={16} />
                </span>
              </div>
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {/* Sub-Filters: Difficulty, Status, Clear */}
            <div className="flex flex-wrap items-center gap-3">
              
              {/* Difficulty Dropdown */}
              <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-2 rounded-lg border border-zinc-800">
                <span className="text-xs text-zinc-500">Difficulty:</span>
                <select
                  value={selectedDifficulty}
                  onChange={(e) => setSelectedDifficulty(e.target.value)}
                  className="dark-select min-w-[110px] bg-transparent text-sm text-zinc-100 outline-none"
                >
                  <option value="All">All</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>

              {/* Status Selector */}
              <div className="flex items-center gap-1.5 bg-zinc-900 px-3 py-2 rounded-lg border border-zinc-800">
                <span className="text-xs text-zinc-500">Status:</span>
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="dark-select min-w-[140px] bg-transparent text-sm text-zinc-100 outline-none"
                >
                  <option value="All">All Statuses</option>
                  <option value="Not Started">Not Started</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Done">Done</option>
                </select>
              </div>

              {/* Clear Filters Button */}
              {(selectedCategory !== "All" || selectedDifficulty !== "All" || selectedStatus !== "All" || searchQuery) && (
                <button
                  onClick={() => {
                    setSelectedCategory("All");
                    setSelectedDifficulty("All");
                    setSelectedStatus("All");
                    setSearchQuery("");
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 border border-rose-500/20 rounded-lg transition-all cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {/* Category Tabs / Row */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin scrollbar-thumb-zinc-800">
            <span className="text-xs text-zinc-500 font-medium mr-2 shrink-0">Category:</span>
            {["All", "JS Functions", "UI Coding", "Algorithmic Coding"].map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-all shrink-0 cursor-pointer ${
                    isActive
                      ? "bg-indigo-500/15 text-indigo-400 border-indigo-500/40"
                      : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200 hover:bg-zinc-850"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

        </div>
      </section>

      {/* --- MAIN SPLIT PANEL OR CONTENT GRID --- */}
      <main className="flex-1 max-w-7xl mx-auto w-full 2xl:px-0 sm:px-8 py-6 flex gap-6 relative overflow-hidden">
        
        {/* QUESTIONS LIST SECTION */}
        <div className="flex-1 min-w-0 flex flex-col">
          
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs font-mono text-zinc-500">
              Showing <strong className="text-zinc-300">{filteredQuestions.length}</strong> of {questions.length} questions
            </span>
            
            <div className="flex items-center gap-1 text-xs text-zinc-400">
              <span className="text-zinc-500">Sorted by:</span>
              <button 
                onClick={() => handleSort("id")}
                className={`px-2 py-1 rounded hover:bg-zinc-850 cursor-pointer ${sortBy === "id" ? "text-indigo-400 font-semibold" : ""}`}
              >
                ID
              </button>
              <button 
                onClick={() => handleSort("difficulty")}
                className={`px-2 py-1 rounded hover:bg-zinc-850 cursor-pointer ${sortBy === "difficulty" ? "text-indigo-400 font-semibold" : ""}`}
              >
                Difficulty
              </button>
              <button 
                onClick={() => handleSort("status")}
                className={`px-2 py-1 rounded hover:bg-zinc-850 cursor-pointer ${sortBy === "status" ? "text-indigo-400 font-semibold" : ""}`}
              >
                Status
              </button>
            </div>
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="text-center py-20 bg-zinc-900/50 border border-zinc-800 rounded-xl p-8 max-w-lg mx-auto mt-6">
              <HelpCircle className="mx-auto text-zinc-600 mb-4" size={48} />
              <h3 className="text-base font-bold text-white mb-1">No matching questions found</h3>
              <p className="text-zinc-450 text-xs leading-relaxed">
                We couldn't find any questions matching your current search and filter combination. Try clearing some filters or searching for different keywords.
              </p>
              <button
                onClick={() => {
                  setSelectedCategory("All");
                  setSelectedDifficulty("All");
                  setSelectedStatus("All");
                  setSearchQuery("");
                }}
                className="mt-4 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-semibold transition-all cursor-pointer"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden md:block overflow-hidden bg-[#111114] border border-zinc-800 rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0c0c0e] border-b border-zinc-800 text-xs font-mono font-bold text-zinc-400 select-none">
                      <th 
                        onClick={() => handleSort("id")}
                        className="py-3 px-4 cursor-pointer hover:text-white transition-all w-24"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>ID</span>
                          <ArrowUpDown size={12} className="opacity-60" />
                        </div>
                      </th>
                      <th 
                        onClick={() => handleSort("title")}
                        className="py-3 px-4 cursor-pointer hover:text-white transition-all"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Question Title</span>
                          <ArrowUpDown size={12} className="opacity-60" />
                        </div>
                      </th>
                      <th className="py-3 px-4">Category</th>
                      <th 
                        onClick={() => handleSort("difficulty")}
                        className="py-3 px-4 cursor-pointer hover:text-white transition-all w-28"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Difficulty</span>
                          <ArrowUpDown size={12} className="opacity-60" />
                        </div>
                      </th>
                      <th 
                        onClick={() => handleSort("status")}
                        className="py-3 px-4 cursor-pointer hover:text-white transition-all w-32"
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Status</span>
                          <ArrowUpDown size={12} className="opacity-60" />
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/50">
                    {filteredQuestions.map((q) => {
                      const qProgress = progress[q.id] || { status: "Not Started", notes: "" };
                      const isSelected = selectedQuestionId === q.id;

                      return (
                        <tr
                           key={q.id}
                           className={`group hover:bg-zinc-900/30 transition-colors cursor-pointer ${
                             isSelected ? "bg-indigo-950/10 border-l-2 border-l-indigo-500" : ""
                           }`}
                        >
                          {/* ID Column */}
                          <td 
                            onClick={() => setSelectedQuestionId(q.id)}
                            className="py-3.5 px-4 font-mono text-xs font-bold text-zinc-500 group-hover:text-zinc-350 transition-colors"
                          >
                            #{q.id}
                          </td>

                          {/* Title Column */}
                          <td 
                            onClick={() => setSelectedQuestionId(q.id)}
                            className="py-3.5 px-4"
                          >
                            <span className="font-semibold text-white group-hover:text-indigo-400 transition-colors text-sm">
                              {q.title}
                            </span>
                          </td>

                          {/* Category Column - Styled Badges */}
                          <td 
                            onClick={() => setSelectedQuestionId(q.id)}
                            className="py-3.5 px-4"
                          >
                            {(() => {
                              const styles = {
                                "JS Functions": "text-indigo-400 bg-indigo-500/10 border-indigo-500/15",
                                "UI Coding": "text-sky-400 bg-sky-500/10 border-sky-500/15",
                                "Algorithmic Coding": "text-rose-400 bg-rose-500/10 border-rose-500/15",
                                "System Design": "text-purple-400 bg-purple-500/10 border-purple-500/15",
                                "Quiz": "text-amber-400 bg-amber-500/10 border-amber-500/15"
                              }[q.category] || "text-zinc-405 bg-zinc-500/10 border-zinc-500/15";

                              const label = q.category === "Algorithmic Coding" ? "ALGORITHMS" : q.category === "Quiz" ? "QUIZ/CONCEPTS" : q.category.toUpperCase();

                              return (
                                <span className={`inline-flex items-center px-2 py-0.5 rounded border text-[9px] font-extrabold font-mono tracking-wider ${styles}`}>
                                  {label}
                                </span>
                              );
                            })()}
                          </td>

                          {/* Difficulty Badge Column - Bullet Dot Tags */}
                          <td 
                            onClick={() => setSelectedQuestionId(q.id)}
                            className="py-3.5 px-4 font-semibold text-xs"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <span className={`w-1.5 h-1.5 rounded-full ${
                                q.difficulty === "Easy" ? "bg-emerald-500" : q.difficulty === "Medium" ? "bg-amber-500" : "bg-rose-500"
                              }`} />
                              <span className={
                                q.difficulty === "Easy" ? "text-emerald-450" : q.difficulty === "Medium" ? "text-amber-450" : "text-rose-450"
                              }>
                                {q.difficulty}
                              </span>
                            </span>
                          </td>

                          {/* Status Dropdown Column - Compact Pill selects */}
                          <td className="py-3.5 px-4">
                            <select
                              value={qProgress.status || "Not Started"}
                              onChange={(e) =>
                                handleUpdateStatus(
                                  q.id,
                                  e.target.value as "Not Started" | "In Progress" | "Done"
                                )
                              }
                              onClick={(e) => e.stopPropagation()}
                              className={`dark-select text-xs font-bold rounded-lg border px-2 py-1.5 bg-transparent outline-none ${
                                qProgress.status === "Done"
                                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                  : qProgress.status === "In Progress"
                                  ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                  : "bg-zinc-850 text-zinc-400 border-zinc-750 hover:border-zinc-700"
                              }`}
                            >
                              <option value="Not Started">To-Do</option>
                              <option value="In Progress">Attempted</option>
                              <option value="Done">Solved</option>
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List View */}
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {filteredQuestions.map((q) => {
                  const qProgress = progress[q.id] || { status: "Not Started", notes: "" };
                  const isSelected = selectedQuestionId === q.id;

                  return (
                    <div
                      key={q.id}
                      onClick={() => setSelectedQuestionId(q.id)}
                      className={`p-4 bg-[#111114] border rounded-lg space-y-3 cursor-pointer hover:bg-zinc-900 transition-all ${
                        isSelected ? "border-indigo-500/50 ring-1 ring-indigo-500/30" : "border-zinc-800"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-zinc-500">#{q.id}</span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase border ${
                              q.difficulty === "Easy"
                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                                : q.difficulty === "Medium"
                                ? "bg-amber-500/10 text-amber-400 border-amber-500/25"
                                : "bg-rose-500/10 text-rose-400 border-rose-500/25"
                            }`}
                          >
                            {q.difficulty}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h4 className="font-semibold text-white text-sm hover:text-indigo-400 transition-colors">
                          {q.title}
                        </h4>
                        <span className="text-zinc-400 text-xs font-medium block mt-1">
                          {q.category}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-zinc-800">
                        <span className="text-[10px] text-zinc-500 font-mono">Status:</span>
                        <select
                          value={qProgress.status || "Not Started"}
                          onChange={(e) =>
                            handleUpdateStatus(
                              q.id,
                              e.target.value as "Not Started" | "In Progress" | "Done"
                            )
                          }
                          onClick={(e) => e.stopPropagation()}
                          className={`dark-select text-xs font-bold rounded-lg border px-2 py-1.5 bg-transparent outline-none ${
                            qProgress.status === "Done"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                              : qProgress.status === "In Progress"
                              ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                              : "bg-zinc-800 text-zinc-400 border-zinc-700 hover:border-zinc-650"
                          }`}
                        >
                          <option value="Not Started">To-Do</option>
                          <option value="In Progress">Attempted</option>
                          <option value="Done">Solved</option>
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* --- LEETCODE-STYLE SLIDE-OUT STUDY PANEL --- */}
        {activeQuestion && (
          <>
            {/* Backdrop overlay for closing on outside click */}
            <div 
              className="fixed inset-0 bg-black/45 backdrop-blur-[1.5px] z-35 transition-opacity" 
              onClick={() => setSelectedQuestionId(null)}
              title="Click outside to close"
            />
            
            <div className="fixed inset-y-0 right-0 z-40 w-full md:w-[600px] lg:w-[720px] bg-[#111114] border-l border-zinc-800/80 shadow-2xl flex flex-col animate-slide-in">
              
              {/* Slide Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/85 bg-[#111114] sticky top-0 z-10">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-zinc-500">#{activeQuestion.id}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                        activeQuestion.difficulty === "Easy"
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          : activeQuestion.difficulty === "Medium"
                          ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                          : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                      }`}
                    >
                      {activeQuestion.difficulty}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 bg-zinc-850 border border-zinc-750/55 rounded text-zinc-400 font-medium font-mono uppercase tracking-wider">
                      {activeQuestion.category === "Quiz" ? "Quiz/Concepts" : activeQuestion.category}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">{activeQuestion.title}</h2>
                </div>
                
                <button
                  onClick={() => setSelectedQuestionId(null)}
                  className="text-zinc-500 hover:text-white hover:bg-zinc-800/60 p-1.5 rounded-lg transition-all cursor-pointer"
                  title="Close question viewer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Main Content Pane */}
              <div className="flex-1 overflow-y-auto p-5 space-y-6 scrollbar-thin">
                
                {/* Question Text Markdown */}
                <div className="prose prose-invert prose-indigo max-w-none">
                  <MarkdownRenderer content={activeQuestion.description} />
                </div>

                {/* STUDY NOTES AREA & STATUS */}
                <div className="pt-6 border-t border-zinc-850 space-y-4">
                  
                  {/* Status selector & Autosave banner */}
                  <div className="flex items-center justify-between flex-wrap gap-2.5">
                    <span className="text-xs font-mono font-bold text-zinc-500 uppercase tracking-widest block">Study Progress</span>
                    
                    {notesSaving && (
                      <span className="text-[11px] text-zinc-400 font-mono flex items-center gap-1 animate-pulse">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                        Autosaving...
                      </span>
                    )}
                  </div>

                  {/* Progress Status Radio Segment */}
                  <div className="grid grid-cols-3 gap-2 bg-[#09090b] p-1.5 rounded-lg border border-zinc-800/80">
                    {(["Not Started", "In Progress", "Done"] as const).map((status) => {
                      const isCurrent = activeQuestionProgress.status === status;
                      return (
                        <button
                          key={status}
                          onClick={() => handleUpdateStatus(activeQuestion.id, status)}
                          className={`py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                            isCurrent
                              ? status === "Done"
                                ? "bg-emerald-600 text-white shadow-md shadow-emerald-950/40"
                                : status === "In Progress"
                                ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/40"
                                : "bg-zinc-700 text-zinc-100"
                              : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                          }`}
                        >
                          {status === "Done" ? "Solved" : status === "In Progress" ? "Attempted" : "To-Do"}
                        </button>
                      );
                    })}
                  </div>

                  {/* Notes Input Text Area */}
                  <div className="space-y-1.5">
                    <label htmlFor="notes-textarea" className="text-xs font-semibold text-zinc-400 block">
                      My Study Notes & Key Observations
                    </label>
                    <textarea
                      id="notes-textarea"
                      value={activeQuestionProgress.notes || ""}
                      onChange={(e) => handleUpdateNotes(activeQuestion.id, e.target.value)}
                      placeholder="Capture your interview thoughts, draft mock code structures, or write down key execution concepts. All notes are saved automatically in real-time as you type..."
                      className="w-full min-h-48 bg-[#09090b] border border-zinc-800/80 focus:border-indigo-500 rounded-lg p-3 font-sans text-xs md:text-sm text-zinc-200 placeholder-zinc-650 focus:outline-none"
                    />
                  </div>

                </div>
              </div>

              {/* Sticky Navigation Footer */}
              <div className="p-4 border-t border-zinc-850 bg-[#111114]/90 backdrop-blur sticky bottom-0 z-10 flex justify-between items-center gap-3">
                <button
                  onClick={() => handleNavigateQuestion("prev")}
                  className="flex items-center gap-1 text-xs font-semibold px-3.5 py-2 bg-zinc-850 hover:bg-zinc-800 text-zinc-300 rounded-lg transition-all cursor-pointer border border-zinc-800/60"
                  title="Previous filtered question"
                >
                  <ChevronLeft size={16} />
                  <span>Prev Question</span>
                </button>

                <button
                  onClick={() => setSelectedQuestionId(null)}
                  className="text-xs text-zinc-500 hover:text-zinc-300 font-medium hidden sm:block cursor-pointer"
                >
                  Close Panel
                </button>

                <button
                  onClick={() => handleNavigateQuestion("next")}
                  className="flex items-center gap-1 text-xs font-semibold px-3.5 py-2 bg-zinc-850 hover:bg-zinc-800 text-zinc-300 rounded-lg transition-all cursor-pointer border border-zinc-800/60"
                  title="Next filtered question"
                >
                  <span>Next Question</span>
                  <ChevronRight size={16} />
                </button>
              </div>

            </div>
          </>
        )}

      </main>

      {/* --- FOOTER --- */}
      <footer className="border-t border-zinc-900 bg-[#09090b] py-6 text-center text-xs text-zinc-500 px-4 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            Designed as a high-performance offline prep client. All progress resides safely inside your browser's Local Storage.
          </p>
          <div className="flex items-center gap-3 font-mono">
            <span className="text-zinc-600">|</span>
            <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded border border-indigo-500/20">
              LocalStorage Connected
            </span>
          </div>
        </div>
      </footer>

      {/* --- DATA MANAGEMENT MODAL --- */}
      <ImportExportModal
        isOpen={isDataModalOpen}
        onClose={() => setIsDataModalOpen(false)}
        questions={questions}
        progress={progress}
        onImportQuestions={handleImportQuestions}
        onImportProgress={handleImportProgress}
        onResetAll={handleResetAll}
      />
    </div>
  );
}
