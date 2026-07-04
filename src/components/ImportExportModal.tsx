import React, { useState } from "react";
import { Copy, Download, Upload, AlertCircle, Check, HelpCircle, X } from "lucide-react";
import { Question, ProgressMap } from "../types";

interface ImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  questions: Question[];
  progress: ProgressMap;
  onImportQuestions: (newQuestions: Question[]) => void;
  onImportProgress: (newProgress: ProgressMap) => void;
  onResetAll: () => void;
}

export function ImportExportModal({
  isOpen,
  onClose,
  questions,
  progress,
  onImportQuestions,
  onImportProgress,
  onResetAll,
}: ImportExportModalProps) {
  const [activeTab, setActiveTab] = useState<"export" | "import_q" | "import_p" | "reset">("export");
  const [jsonInput, setJsonInput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const getProgressExportJSON = () => JSON.stringify(progress, null, 2);

  const handleCopyProgress = () => {
    navigator.clipboard.writeText(getProgressExportJSON());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadProgress = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(getProgressExportJSON());
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "fe-interview-progress-backup.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImportQuestionsSubmit = () => {
    setErrorMsg("");
    setSuccessMsg("");
    try {
      if (!jsonInput.trim()) {
        setErrorMsg("Please paste a valid JSON array of questions.");
        return;
      }
      const parsed = JSON.parse(jsonInput);
      if (!Array.isArray(parsed)) {
        setErrorMsg("Input must be a JSON array of questions.");
        return;
      }

      for (let i = 0; i < parsed.length; i++) {
        const item = parsed[i];
        if (!item.id || typeof item.id !== "string") {
          setErrorMsg(`Question at index ${i} is missing a valid 'id' string.`);
          return;
        }
        if (!item.title || typeof item.title !== "string") {
          setErrorMsg(`Question [ID: ${item.id || i}] is missing a 'title' string.`);
          return;
        }
        if (!item.category || !["JS Functions", "UI Coding", "System Design", "Quiz"].includes(item.category)) {
          setErrorMsg(`Question [ID: ${item.id}] must have a 'category' of: "JS Functions", "UI Coding", "System Design", or "Quiz".`);
          return;
        }
        if (!item.difficulty || !["Easy", "Medium", "Hard"].includes(item.difficulty)) {
          setErrorMsg(`Question [ID: ${item.id}] must have a 'difficulty' of: "Easy", "Medium", or "Hard".`);
          return;
        }
        if (typeof item.description !== "string") {
          setErrorMsg(`Question [ID: ${item.id}] is missing a 'description' string.`);
          return;
        }
      }

      onImportQuestions(parsed);
      setSuccessMsg(`Successfully imported ${parsed.length} questions!`);
      setJsonInput("");
    } catch (err: any) {
      setErrorMsg(`JSON Parse Error: ${err.message}`);
    }
  };

  const handleImportProgressSubmit = () => {
    setErrorMsg("");
    setSuccessMsg("");
    try {
      if (!jsonInput.trim()) {
        setErrorMsg("Please paste a valid progress JSON.");
        return;
      }
      const parsed = JSON.parse(jsonInput);
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        setErrorMsg("Input must be a progress JSON object mapping question IDs to status and notes.");
        return;
      }

      const keys = Object.keys(parsed);
      for (const key of keys) {
        const item = parsed[key];
        if (typeof item !== "object" || item === null) {
          setErrorMsg(`Item under question ID "${key}" is not a valid object.`);
          return;
        }
        if (item.status && !["Not Started", "In Progress", "Done"].includes(item.status)) {
          setErrorMsg(`Item under ID "${key}" has an invalid status: "${item.status}".`);
          return;
        }
      }

      onImportProgress(parsed);
      setSuccessMsg(`Successfully restored progress for ${keys.length} items!`);
      setJsonInput("");
    } catch (err: any) {
      setErrorMsg(`JSON Parse Error: ${err.message}`);
    }
  };

  const tabs = [
    { key: "export", label: "Export Backup", content: (
      <div className="space-y-4 p-2">
        <p className="text-zinc-400 text-sm">Export your current study progress as a JSON backup file.</p>
        <div className="bg-zinc-950 p-4 rounded-lg border border-zinc-800 space-y-3">
          <div className="flex justify-between items-center text-xs text-zinc-400 font-mono">
            <span>BACKUP FORMAT (JSON)</span>
            <span>{Object.keys(progress).length} items tracked</span>
          </div>
          <textarea readOnly value={getProgressExportJSON()} className="w-full min-h-64 bg-[#09090b] border border-zinc-800 rounded-lg p-3 font-mono text-xs text-zinc-300" />
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button onClick={handleCopyProgress} className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-sm">
            {copied ? <Check size={16} className="text-indigo-400" /> : <Copy size={16} />}
            {copied ? "Copied to Clipboard!" : "Copy JSON Data"}
          </button>
          <button onClick={handleDownloadProgress} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm">
            <Download size={16} />
            Download Backup File
          </button>
        </div>
      </div>
    ) },
    { key: "import_p", label: "Restore Progress", content: (
      <div className="space-y-4 p-2">
        <p className="text-zinc-400 text-sm">Paste exported JSON progress data below to restore your progress.</p>
        <textarea value={jsonInput} onChange={(e) => setJsonInput(e.target.value)} placeholder='{"JS-01": {"status": "Done", "notes": "Remember to preserve context."}}' className="w-full min-h-48 bg-[#09090b] border border-zinc-800 rounded-lg p-3 font-mono text-xs text-zinc-300" />
        {errorMsg && <div className="rounded-lg border border-red-900/60 bg-red-950/40 p-3 text-sm text-red-300">{errorMsg}</div>}
        {successMsg && <div className="rounded-lg border border-emerald-900/60 bg-emerald-950/40 p-3 text-sm text-emerald-300">{successMsg}</div>}
        <button onClick={handleImportProgressSubmit} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm">
          <Upload size={16} />
          Restore Progress
        </button>
      </div>
    ) },
    { key: "import_q", label: "Import Questions", content: (
      <div className="space-y-4 p-2">
        <p className="text-zinc-400 text-sm">Replace or update the active dataset with a valid JSON array of question objects.</p>
        <div className="bg-zinc-950/60 p-3 rounded-lg border border-zinc-800 text-[11px] text-zinc-400 font-mono space-y-1">
          <span className="font-semibold text-zinc-300 flex items-center gap-1">
            <HelpCircle size={12} className="text-indigo-400" />
            SCHEMA FORMAT:
          </span>
          <p>Array of: {"{"} id: string, title: string, category: "JS Functions" | "UI Coding" | "System Design" | "Quiz", difficulty: "Easy" | "Medium" | "Hard", description: string {"}"}</p>
        </div>
        <textarea value={jsonInput} onChange={(e) => setJsonInput(e.target.value)} placeholder='[{"id":"CUSTOM-01","title":"My Custom Problem","category":"JS Functions","difficulty":"Easy","description":"Problem description..."}]' className="w-full min-h-48 bg-[#09090b] border border-zinc-800 rounded-lg p-3 font-mono text-xs text-zinc-300" />
        {errorMsg && <div className="rounded-lg border border-red-900/60 bg-red-950/40 p-3 text-sm text-red-300">{errorMsg}</div>}
        {successMsg && <div className="rounded-lg border border-emerald-900/60 bg-emerald-950/40 p-3 text-sm text-emerald-300">{successMsg}</div>}
        <button onClick={handleImportQuestionsSubmit} className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm">
          <Upload size={16} />
          Replace Question Dataset
        </button>
      </div>
    ) },
    { key: "reset", label: "Reset App", content: (
      <div className="space-y-4 p-2">
        <div className="flex items-start gap-3 p-4 bg-red-950/30 border border-red-900/40 rounded-xl">
          <AlertCircle size={22} className="text-red-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-semibold text-white text-sm">Dangerous Action</h4>
            <p className="text-zinc-400 text-xs leading-relaxed">This will delete all local notes and restore the default seed questions.</p>
          </div>
        </div>
        <button onClick={() => { if (confirm("Are you absolutely sure you want to wipe all progress?")) { onResetAll(); setSuccessMsg("Application has been completely reset to factory defaults."); } }} className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-sm">
          Reset All Tracker Data
        </button>
        {successMsg && <div className="rounded-lg border border-emerald-900/60 bg-emerald-950/40 p-3 text-sm text-emerald-300">{successMsg}</div>}
      </div>
    ) },
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-5xl rounded-xl border border-zinc-800 bg-[#09090b] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 bg-[#111114] px-5 py-4">
          <h3 className="text-white font-semibold">Data Management</h3>
          <button onClick={onClose} className="text-zinc-400 hover:text-white">
            <X size={18} />
          </button>
        </div>
        <div className="p-4">
          <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3 mb-4">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => { setActiveTab(tab.key as "export" | "import_q" | "import_p" | "reset"); setErrorMsg(""); setSuccessMsg(""); if (tab.key !== "import_q" && tab.key !== "import_p") { setJsonInput(""); } }}
                className={`rounded-lg px-3 py-2 text-sm ${activeTab === tab.key ? "bg-indigo-600 text-white" : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {tabs.find((tab) => tab.key === activeTab)?.content}
        </div>
      </div>
    </div>
  );
}
