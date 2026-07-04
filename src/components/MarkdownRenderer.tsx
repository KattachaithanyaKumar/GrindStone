import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  // Regex to split by code blocks: ```language [code] ```
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-4 text-zinc-300 leading-relaxed text-sm md:text-base">
      {parts.map((part, index) => {
        if (part.startsWith("```")) {
          // Extract language and code
          const match = part.match(/```(\w*)\n([\s\S]*?)```/);
          const lang = match ? match[1] : "";
          const code = match ? match[2].trim() : part.replace(/```/g, "").trim();

          return (
            <React.Fragment key={index}>
              <CodeBlock code={code} language={lang} />
            </React.Fragment>
          );
        } else {
          return (
            <React.Fragment key={index}>
              <TextBlock text={part} />
            </React.Fragment>
          );
        }
      })}
    </div>
  );
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 200);
    } catch (err) {
      console.error("Failed to copy!", err);
    }
  };

  return (
    <div className="my-4 rounded-lg overflow-hidden border border-zinc-800 bg-zinc-950 font-mono text-xs md:text-sm">
      <div className="flex justify-between items-center px-4 py-2 bg-zinc-900 border-b border-zinc-800 text-zinc-400 select-none">
        <span className="uppercase text-[10px] tracking-widest font-bold text-zinc-500">
          {language || "code"}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 hover:text-zinc-200 transition-colors text-xs py-1 px-2 rounded hover:bg-zinc-800"
          title="Copy code"
        >
          {copied ? (
            <>
              <Check size={13} className="text-emerald-500" />
              <span className="text-emerald-500 font-medium">Copied!</span>
            </>
          ) : (
            <>
              <Copy size={13} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-zinc-100 max-h-96">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function TextBlock({ text }: { text: string }) {
  // Split text block into lines to process headers, lists, and paragraphs
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];
  let inList = false;

  const flushList = (key: number) => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`list-${key}`} className="list-disc pl-5 my-3 space-y-1.5 text-zinc-300">
          {listItems}
        </ul>
      );
      listItems = [];
      inList = false;
    }
  };

  lines.forEach((line, lineIdx) => {
    const trimmed = line.trim();

    // Handle horizontal rules
    if (trimmed === "---") {
      flushList(lineIdx);
      elements.push(<hr key={lineIdx} className="my-6 border-zinc-800" />);
      return;
    }

    // Handle headers
    const headerMatch = line.match(/^(#{1,6})\s+(.*)$/);
    if (headerMatch) {
      flushList(lineIdx);
      const level = headerMatch[1].length;
      const title = headerMatch[2];
      const parsedText = parseInlineMarkdown(title);

      if (level === 1) {
        elements.push(<h1 key={lineIdx} className="text-2xl font-bold text-white mt-6 mb-3 tracking-tight">{parsedText}</h1>);
      } else if (level === 2) {
        elements.push(<h2 key={lineIdx} className="text-xl font-semibold text-white mt-5 mb-2.5 tracking-tight">{parsedText}</h2>);
      } else {
        elements.push(<h3 key={lineIdx} className="text-lg font-medium text-white mt-4 mb-2 tracking-tight">{parsedText}</h3>);
      }
      return;
    }

    // Handle bullet list items (starting with - or * )
    const bulletMatch = line.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      inList = true;
      listItems.push(
        <li key={lineIdx} className="pl-1">
          {parseInlineMarkdown(bulletMatch[1])}
        </li>
      );
      return;
    }

    // Handle numbered list items (starting with 1. 2. etc)
    const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      flushList(lineIdx);
      elements.push(
        <div key={lineIdx} className="flex gap-2.5 my-2 text-zinc-300">
          <span className="font-mono text-zinc-500 select-none min-w-[18px] text-right">{numMatch[1]}.</span>
          <div className="flex-1">{parseInlineMarkdown(numMatch[2])}</div>
        </div>
      );
      return;
    }

    // If we reach a blank line, flush the list and do nothing
    if (!trimmed) {
      flushList(lineIdx);
      return;
    }

    // If it's a regular line, check if we were in a list
    if (inList) {
      // If it has indentation, treat as part of last list item
      if (line.startsWith("  ") || line.startsWith("\t")) {
        // Append to the last item
        const lastIdx = listItems.length - 1;
        if (lastIdx >= 0) {
          listItems[lastIdx] = (
            <React.Fragment key={lineIdx}>
              {listItems[lastIdx]}
              <span className="block mt-1 text-zinc-400">
                {parseInlineMarkdown(trimmed)}
              </span>
            </React.Fragment>
          );
        }
        return;
      } else {
        flushList(lineIdx);
      }
    }

    // Just a normal paragraph line
    elements.push(
      <p key={lineIdx} className="my-3 text-zinc-300 leading-relaxed">
        {parseInlineMarkdown(line)}
      </p>
    );
  });

  // Flush any remaining list items
  flushList(lines.length);

  return <>{elements}</>;
}

function parseInlineMarkdown(text: string): React.ReactNode[] {
  // Parse bold (**text**), italics (*text*), inline code (`code`), links ([text](url))
  // We can do a progressive regex tokenization or split by tags
  let tokens: { type: "text" | "bold" | "italic" | "code" | "link"; text: string; url?: string }[] = [{ type: "text", text }];

  // 1. Process inline code: `code`
  tokens = tokens.flatMap((token) => {
    if (token.type !== "text") return [token];
    const parts = token.text.split(/(`[^`]+`)/g);
    return parts.map((part) => {
      if (part.startsWith("`") && part.endsWith("`")) {
        return { type: "code", text: part.slice(1, -1) };
      }
      return { type: "text", text: part };
    });
  });

  // 2. Process bold: **bold**
  tokens = tokens.flatMap((token) => {
    if (token.type !== "text") return [token];
    const parts = token.text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return { type: "bold", text: part.slice(2, -2) };
      }
      return { type: "text", text: part };
    });
  });

  // 3. Process italic: *italic* (only single asterisk, avoiding bold remnants)
  tokens = tokens.flatMap((token) => {
    if (token.type !== "text") return [token];
    const parts = token.text.split(/(\*[^*]+\*)/g);
    return parts.map((part) => {
      if (part.startsWith("*") && part.endsWith("*")) {
        return { type: "italic", text: part.slice(1, -1) };
      }
      return { type: "text", text: part };
    });
  });

  // 4. Process links: [text](url)
  tokens = tokens.flatMap((token) => {
    if (token.type !== "text") return [token];
    const parts = token.text.split(/(\[[^\]]+\]\([^)]+\))/g);
    return parts.map((part) => {
      const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (match) {
        return { type: "link", text: match[1], url: match[2] };
      }
      return { type: "text", text: part };
    });
  });

  return tokens.map((token, i) => {
    switch (token.type) {
      case "code":
        return (
          <code
            key={i}
            className="px-1.5 py-0.5 rounded bg-zinc-800 text-amber-400 font-mono text-xs md:text-sm border border-zinc-700/50"
          >
            {token.text}
          </code>
        );
      case "bold":
        return <strong key={i} className="font-semibold text-white">{token.text}</strong>;
      case "italic":
        return <em key={i} className="italic text-zinc-200">{token.text}</em>;
      case "link":
        return (
          <a
            key={i}
            href={token.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-400 hover:text-emerald-300 underline font-medium transition-colors"
          >
            {token.text}
          </a>
        );
      default:
        return <span key={i}>{token.text}</span>;
    }
  });
}
