"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Clock } from "lucide-react";
import { ReadingProgress } from "@/components/interior/reading-progress";
import { MarkdownRenderer } from "@/components/blog/markdown-renderer";
import type { Post } from "@/lib/posts";

export function BlogPostClient({ post }: { post: Post }) {
  const articleRef = useRef<HTMLElement>(null);

  // Strip duplicate leading H1 if it begins the article
  let articleContent = post.content;
  if (articleContent.startsWith("# ")) {
    const firstNewline = articleContent.indexOf("\n");
    if (firstNewline !== -1) {
      articleContent = articleContent.slice(firstNewline).trim();
    }
  }

  return (
    <>
      {/* Pinned Top Navigation & Reading Progress */}
      <div className="fixed top-0 left-0 right-0 z-50 flex justify-center pointer-events-none">
        <header className="w-full max-w-[450px] bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border-b border-l border-r border-neutral-200 dark:border-neutral-800 px-4 pt-3 pb-2.5 pointer-events-auto flex flex-col gap-2 shadow-xs transition-colors">
          <div className="w-full flex items-center justify-between">
            <Link
              href="/blog"
              className="inline-flex items-center gap-1.5 text-xs font-open uppercase tracking-wider text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Writing
            </Link>
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-neutral-400 dark:text-neutral-500">
              <Clock className="w-3 h-3" />
              <span>{post.readingTime}</span>
            </div>
          </div>
          <ReadingProgress target={articleRef} words={post.wordCount} className="w-full" />
        </header>
      </div>

      {/* Article Container (pt-24 leaves room for the pinned header) */}
      <article ref={articleRef} className="w-full flex flex-col text-left pt-24">
        {/* Post Header */}
        <div className="flex flex-col gap-3 pb-4 border-b border-neutral-100 dark:border-neutral-800/80 mb-6">
          <h1 className="font-open font-bold text-2xl md:text-[26px] tracking-tight text-neutral-900 dark:text-neutral-50 leading-snug">
            {post.title}
          </h1>

          <div className="flex items-center gap-3 text-xs font-open text-neutral-400 dark:text-neutral-500">
            {post.formattedDate && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {post.formattedDate}
              </span>
            )}
            <span className="inline-block w-1 h-1 rounded-full bg-neutral-300 dark:bg-neutral-700" />
            <span>Atharv Remeshan</span>
          </div>
        </div>

        {/* Render Markdown Content */}
        <MarkdownRenderer content={articleContent} />

        {/* Back to Blog footer card */}
        <div className="mt-12 pt-6 border-t border-neutral-200 dark:border-neutral-800 flex flex-col items-center gap-3 text-center">
          <p className="font-open text-xs text-neutral-500">
            Thanks for reading!
          </p>
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/60 hover:bg-neutral-100 dark:hover:bg-neutral-800 font-open text-xs font-medium text-neutral-800 dark:text-neutral-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to all writing
          </Link>
        </div>
      </article>
    </>
  );
}
