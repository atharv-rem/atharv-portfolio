"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Image as ImageIcon } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
}

function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  return (
    <div className="relative group my-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-900 overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-neutral-950/70 border-b border-neutral-800 text-[11px] font-mono text-neutral-400">
        <span>{language || "text"}</span>
        <button
          onClick={handleCopy}
          aria-label="Copy code"
          className="flex items-center gap-1 hover:text-white transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs font-mono text-neutral-100 leading-relaxed selection:bg-neutral-700">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function ImageCard({ alt, src }: { alt: string; src: string }) {
  const [hasError, setHasError] = useState(false);

  // Normalize image paths if coming from PagesCMS
  let imageSrc = src;
  if (src.startsWith("../screenshots/")) {
    imageSrc = `/images/${src.replace("../screenshots/", "")}`;
  } else if (src.startsWith("../diagrams/")) {
    imageSrc = `/images/${src.replace("../diagrams/", "")}`;
  }

  if (hasError) {
    return (
      <figure className="my-5 flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/50 text-neutral-500">
        <ImageIcon className="w-8 h-8 mb-2 stroke-[1.5] text-neutral-400" />
        <figcaption className="text-xs font-open text-center text-neutral-600 dark:text-neutral-400">
          {alt || "Image preview"}
        </figcaption>
        <span className="text-[10px] font-mono text-neutral-400 mt-1">{src}</span>
      </figure>
    );
  }

  return (
    <figure className="my-5 w-full flex flex-col items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageSrc}
        alt={alt}
        onError={() => setHasError(true)}
        className="w-full h-auto rounded-xl border border-neutral-200 dark:border-neutral-800 object-cover shadow-sm"
        loading="lazy"
      />
      {alt && (
        <figcaption className="mt-2 text-xs font-open text-center text-neutral-500 dark:text-neutral-400">
          {alt}
        </figcaption>
      )}
    </figure>
  );
}

function parseInline(text: string): React.ReactNode[] {
  // Regex parsing for bold, italic, code, links
  const elements: React.ReactNode[] = [];
  let remaining = text;
  let keyIndex = 0;

  while (remaining.length > 0) {
    // Inline code: `code`
    const codeMatch = remaining.match(/^`([^`]+)`/);
    if (codeMatch) {
      elements.push(
        <code
          key={`code-${keyIndex++}`}
          className="px-1.5 py-0.5 rounded-[5px] bg-neutral-100 dark:bg-neutral-800/80 font-mono text-[12px] text-neutral-800 dark:text-neutral-200 border border-neutral-200/80 dark:border-neutral-700/60"
        >
          {codeMatch[1]}
        </code>
      );
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }

    // Bold: **text**
    const boldMatch = remaining.match(/^\*\*([^*]+)\*\*/);
    if (boldMatch) {
      elements.push(
        <strong key={`bold-${keyIndex++}`} className="font-semibold text-neutral-900 dark:text-neutral-100">
          {parseInline(boldMatch[1])}
        </strong>
      );
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }

    // Italic: *text* or _text_
    const italicMatch = remaining.match(/^[*_]([^*_]+)[*_]/);
    if (italicMatch) {
      elements.push(
        <em key={`italic-${keyIndex++}`} className="italic text-neutral-800 dark:text-neutral-300">
          {parseInline(italicMatch[1])}
        </em>
      );
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }

    // Links: [text](url)
    const linkMatch = remaining.match(/^\[([^\]]+)\]\(([^)]+)\)/);
    if (linkMatch) {
      const linkText = linkMatch[1];
      const linkHref = linkMatch[2];
      const isExternal = linkHref.startsWith("http://") || linkHref.startsWith("https://");

      if (isExternal) {
        elements.push(
          <a
            key={`link-${keyIndex++}`}
            href={linkHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-blue-600 dark:text-blue-400 hover:underline underline-offset-2 font-medium"
          >
            <span>{linkText}</span>
            <ExternalLink className="w-3 h-3 inline ml-0.5 opacity-70" />
          </a>
        );
      } else {
        elements.push(
          <Link
            key={`link-${keyIndex++}`}
            href={linkHref}
            className="text-blue-600 dark:text-blue-400 hover:underline underline-offset-2 font-medium"
          >
            {linkText}
          </Link>
        );
      }
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }

    // Normal text chunk up to next special character
    const nextSpecial = remaining.search(/[`*_\[]/);
    if (nextSpecial === -1) {
      elements.push(remaining);
      break;
    } else if (nextSpecial === 0) {
      // Unmatched special char, take 1 character
      elements.push(remaining[0]);
      remaining = remaining.slice(1);
    } else {
      elements.push(remaining.slice(0, nextSpecial));
      remaining = remaining.slice(nextSpecial);
    }
  }

  return elements;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const lines = content.split(/\r?\n/);
  const elements: React.ReactNode[] = [];
  let i = 0;
  let elemKey = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    // Skip empty lines
    if (!line) {
      i++;
      continue;
    }

    // Horizontal Rule
    if (/^(\*\*\*|---|___)$/.test(line)) {
      elements.push(
        <hr
          key={`hr-${elemKey++}`}
          className="my-7 border-t border-neutral-200 dark:border-neutral-800"
        />
      );
      i++;
      continue;
    }

    // Fenced Code Block
    if (line.startsWith("```")) {
      const language = line.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // Skip closing ```
      elements.push(
        <CodeBlock
          key={`codeblock-${elemKey++}`}
          code={codeLines.join("\n")}
          language={language}
        />
      );
      continue;
    }

    // Headings
    if (line.startsWith("# ")) {
      elements.push(
        <h1
          key={`h1-${elemKey++}`}
          className="font-open font-bold text-xl md:text-2xl text-neutral-900 dark:text-neutral-50 mt-8 mb-3 tracking-tight"
        >
          {parseInline(line.replace("# ", ""))}
        </h1>
      );
      i++;
      continue;
    }

    if (line.startsWith("## ")) {
      elements.push(
        <h2
          key={`h2-${elemKey++}`}
          className="font-open font-bold text-lg md:text-xl text-neutral-900 dark:text-neutral-100 mt-7 mb-2.5 tracking-tight border-b border-neutral-100 dark:border-neutral-800/80 pb-1.5"
        >
          {parseInline(line.replace("## ", ""))}
        </h2>
      );
      i++;
      continue;
    }

    if (line.startsWith("### ")) {
      elements.push(
        <h3
          key={`h3-${elemKey++}`}
          className="font-open font-semibold text-base md:text-lg text-neutral-900 dark:text-neutral-100 mt-6 mb-2 tracking-tight"
        >
          {parseInline(line.replace("### ", ""))}
        </h3>
      );
      i++;
      continue;
    }

    if (line.startsWith("#### ")) {
      elements.push(
        <h4
          key={`h4-${elemKey++}`}
          className="font-open font-semibold text-sm md:text-base text-neutral-900 dark:text-neutral-200 mt-5 mb-1.5"
        >
          {parseInline(line.replace("#### ", ""))}
        </h4>
      );
      i++;
      continue;
    }

    // Image: ![alt](url)
    const imgMatch = line.match(/^!\[(.*?)\]\((.*?)\)$/);
    if (imgMatch) {
      elements.push(
        <ImageCard
          key={`img-${elemKey++}`}
          alt={imgMatch[1]}
          src={imgMatch[2]}
        />
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      const quoteText = quoteLines.join("\n");
      const isProblemFix = quoteText.includes("Problem → Fix");
      const isDiagram = quoteText.includes("Diagram") || quoteText.includes("📊");

      if (isProblemFix) {
        elements.push(
          <div
            key={`quote-${elemKey++}`}
            className="my-5 p-4 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] text-neutral-800 dark:text-neutral-200 font-open text-[13.5px] leading-relaxed shadow-sm"
          >
            {quoteLines.map((ql, qIdx) => (
              <p key={qIdx} className={qIdx > 0 ? "mt-2" : ""}>
                {parseInline(ql)}
              </p>
            ))}
          </div>
        );
      } else if (isDiagram) {
        elements.push(
          <div
            key={`quote-${elemKey++}`}
            className="my-5 p-4 rounded-xl border border-blue-500/30 bg-blue-500/[0.06] text-neutral-800 dark:text-neutral-200 font-open text-[13.5px] leading-relaxed shadow-sm"
          >
            {quoteLines.map((ql, qIdx) => (
              <p key={qIdx} className={qIdx > 0 ? "mt-2" : ""}>
                {parseInline(ql)}
              </p>
            ))}
          </div>
        );
      } else {
        elements.push(
          <blockquote
            key={`quote-${elemKey++}`}
            className="my-5 pl-4 border-l-2 border-neutral-300 dark:border-neutral-700 italic font-open text-neutral-700 dark:text-neutral-300 text-[13.5px] leading-relaxed"
          >
            {quoteLines.map((ql, qIdx) => (
              <p key={qIdx} className={qIdx > 0 ? "mt-1.5" : ""}>
                {parseInline(ql)}
              </p>
            ))}
          </blockquote>
        );
      }
      continue;
    }

    // Markdown Table: line starting with |
    if (line.startsWith("|") && line.endsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tableLines.push(lines[i].trim());
        i++;
      }

      if (tableLines.length >= 2) {
        const headerRow = tableLines[0]
          .split("|")
          .slice(1, -1)
          .map((cell) => cell.trim());
        // Skip separator row (tableLines[1])
        const bodyRows = tableLines.slice(2).map((row) =>
          row
            .split("|")
            .slice(1, -1)
            .map((cell) => cell.trim())
        );

        elements.push(
          <div
            key={`table-${elemKey++}`}
            className="my-5 w-full overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-sm"
          >
            <table className="w-full text-left text-xs font-open border-collapse">
              <thead>
                <tr className="bg-neutral-50 dark:bg-neutral-800/60 border-b border-neutral-200 dark:border-neutral-800">
                  {headerRow.map((h, hIdx) => (
                    <th
                      key={hIdx}
                      className="p-2.5 font-semibold text-neutral-900 dark:text-neutral-100"
                    >
                      {parseInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800/60 bg-white dark:bg-neutral-900/40">
                {bodyRows.map((r, rIdx) => (
                  <tr
                    key={rIdx}
                    className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30 transition-colors"
                  >
                    {r.map((c, cIdx) => (
                      <td
                        key={cIdx}
                        className="p-2.5 text-neutral-700 dark:text-neutral-300 leading-relaxed align-top"
                      >
                        {parseInline(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Unordered List: line starting with - or *
    if (/^[-*]\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      elements.push(
        <ul
          key={`ul-${elemKey++}`}
          className="my-4 list-disc pl-5 space-y-1.5 font-open text-[13.5px] text-neutral-700 dark:text-neutral-300 leading-relaxed"
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{parseInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered List: line starting with \d+\.
    if (/^\d+\.\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      elements.push(
        <ol
          key={`ol-${elemKey++}`}
          className="my-4 list-decimal pl-5 space-y-1.5 font-open text-[13.5px] text-neutral-700 dark:text-neutral-300 leading-relaxed"
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{parseInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Default: Regular Paragraph
    // Group consecutive regular lines into a paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith("```") &&
      !lines[i].trim().startsWith(">") &&
      !/^(\*\*\*|---|___)$/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith("|") &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().match(/^!\[(.*?)\]\((.*?)\)$/)
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }

    elements.push(
      <p
        key={`p-${elemKey++}`}
        className="font-open text-[13.5px] text-neutral-600 dark:text-neutral-400 leading-relaxed mb-4 text-left"
      >
        {parseInline(paraLines.join(" "))}
      </p>
    );
  }

  return <div className="w-full flex flex-col">{elements}</div>;
}
