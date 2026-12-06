import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BottomNavbar } from "../../components/bottom-navbar";
import { ReverseDiagonalBoxPattern } from "@/components/background-pattern/reverse-diagonal-box-pattern";
import { getPostBySlug, getAllPostSlugs } from "@/lib/posts";
import { BlogPostClient } from "./post-client";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  const slugs = getAllPostSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) {
    return {
      title: "Post Not Found",
    };
  }
  return {
    title: `${post.title} - Atharv Remeshan`,
    description: post.excerpt || `Read ${post.title} by Atharv Remeshan`,
  };
}

async function PostContent({ params }: Props) {
  const { slug } = await params;
  const post = getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  return <BlogPostClient post={post} />;
}

function BlogPostSkeleton() {
  return (
    <div className="w-full flex flex-col animate-pulse pt-24">
      <div className="w-full flex items-center justify-between pb-4 border-b border-neutral-100 dark:border-neutral-800 mb-6">
        <div className="w-20 h-4 bg-neutral-200 dark:bg-neutral-800 rounded" />
        <div className="w-16 h-4 bg-neutral-200 dark:bg-neutral-800 rounded" />
      </div>
      <div className="w-full h-8 bg-neutral-200 dark:bg-neutral-800 rounded mb-3" />
      <div className="w-3/4 h-8 bg-neutral-200 dark:bg-neutral-800 rounded mb-6" />
      <div className="w-36 h-4 bg-neutral-200 dark:bg-neutral-800 rounded mb-8" />
      <div className="space-y-3">
        <div className="w-full h-4 bg-neutral-200 dark:bg-neutral-800 rounded" />
        <div className="w-full h-4 bg-neutral-200 dark:bg-neutral-800 rounded" />
        <div className="w-5/6 h-4 bg-neutral-200 dark:bg-neutral-800 rounded" />
      </div>
    </div>
  );
}

export default function BlogPost({ params }: Props) {
  return (
    <ReverseDiagonalBoxPattern className="flex min-h-screen flex-col items-center justify-between bg-[#FAFAFA] dark:bg-neutral-950 relative w-full">
      <div className="absolute inset-0 z-0" />
      <div className="bg-white dark:bg-neutral-900 flex min-h-screen flex-col items-center justify-start w-full max-w-[450px] px-4 border-l border-r border-neutral-200 dark:border-neutral-800 relative z-10 pb-28">
        <Suspense fallback={<BlogPostSkeleton />}>
          <PostContent params={params} />
        </Suspense>
        <BottomNavbar />
      </div>
    </ReverseDiagonalBoxPattern>
  );
}
