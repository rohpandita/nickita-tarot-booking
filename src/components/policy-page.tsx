export function PolicyPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
      <h1 className="font-display text-4xl text-white">{title}</h1>
      <div className="mt-8 space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-7 leading-relaxed text-stone-300 backdrop-blur-xl sm:p-9 [&_a]:text-rose-200 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-white [&_h2:first-child]:mt-0 [&_strong]:text-white [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">
        {children}
      </div>
    </main>
  );
}
