export default function BlogPostLoading() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between bg-[#FAFAFA] dark:bg-neutral-950 relative w-full">
      <div className="absolute inset-0 z-0" />
      <div className="bg-white dark:bg-neutral-900 flex min-h-screen flex-col items-center justify-start w-full max-w-[450px] px-4 border-l border-r border-neutral-200 dark:border-neutral-800 relative z-10 pb-28">
        <div className="w-full flex flex-col animate-pulse pt-4">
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
      </div>
    </main>
  );
}
