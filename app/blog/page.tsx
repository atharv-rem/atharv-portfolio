import type { Metadata } from "next";
import Link from "next/link";
import { BottomNavbar } from "../components/bottom-navbar";
import { ReverseDiagonalBoxPattern } from "@/components/background-pattern/reverse-diagonal-box-pattern";
import { getAllPosts } from "@/lib/posts";
import { ArrowUpRight, Calendar, Clock } from "lucide-react";

export const metadata: Metadata = {
  title: "Blog - Atharv Remeshan",
  description: "Thoughts on engineering, system architecture, and building fast tools by Atharv Remeshan.",
};

export default function BlogPage() {
  const posts = getAllPosts();

  return (
    <ReverseDiagonalBoxPattern className="flex min-h-screen flex-col items-center justify-between bg-[#FAFAFA] dark:bg-neutral-950 relative w-full">
      <div className="absolute inset-0 z-0" />
      <div className="bg-white dark:bg-neutral-900 flex flex-col items-start min-h-screen justify-start w-full max-w-[450px] px-4 border-l border-r border-neutral-200 dark:border-neutral-800 relative z-10 pb-28">
        <div className="h-[20px] w-[calc(100%+2rem)] pattern-hatch border-b border-t border-neutral-200 dark:border-neutral-800 -mx-4" />
        <h1 className="text-[clamp(4.5rem,17vw,50px)] font-heuvel uppercase text-[#3b3b3b] dark:text-neutral-200 mt-[10px]">
          Blog
        </h1>
        <p className="font-open text-[15px] text-neutral-600 dark:text-neutral-400 -mt-4.5 mb-6">
          Thoughts on engineering, systems architecture, and building products.
        </p>

        <div className="flex flex-col gap-3.5 w-full">
          {posts.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-neutral-200 dark:border-neutral-800 rounded-xl text-neutral-500 font-open text-sm">
              No posts published yet.
            </div>
          ) : (
            posts.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="group relative flex flex-col gap-2 p-4 border border-neutral-200 dark:border-neutral-800 rounded-[15px] hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-all duration-200 w-full shadow-surface ring-hairline ring-black/6 dark:ring-white/10 hover:border-neutral-300 dark:hover:border-neutral-700"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-[15px] font-semibold font-open text-neutral-900 dark:text-neutral-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug">
                    {post.title}
                  </h2>
                  <ArrowUpRight className="w-4 h-4 text-neutral-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0 mt-0.5" />
                </div>

                {post.excerpt && (
                  <p className="font-open text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                    {post.excerpt}
                  </p>
                )}

                <div className="flex items-center gap-3 pt-1 text-[11px] font-open text-neutral-400 dark:text-neutral-500">
                  {post.formattedDate && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {post.formattedDate}
                    </span>
                  )}
                  <span className="inline-block w-1 h-1 rounded-full bg-neutral-300 dark:bg-neutral-700" />
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {post.readingTime}
                  </span>
                </div>
              </Link>
            ))
          )}
        </div>

        <BottomNavbar />
      </div>
    </ReverseDiagonalBoxPattern>
  );
}
