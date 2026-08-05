export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center relative bg-paper bg-chart-grid px-4 py-8 text-ink">
      <div className="relative z-10 w-full max-w-md animate-settle-in">
        {/* Logo & Brand Header */}
        <div className="flex flex-col items-center justify-center text-center mb-6">
          <div className="w-9 h-9 rounded-sm bg-verdigris flex items-center justify-center text-paper font-mono text-sm font-bold shadow-sm mb-2">
            NP
          </div>
          <span className="text-2xl font-serif font-bold text-ink tracking-tight">
            NetworkPath
          </span>
          <span className="font-mono text-[10px] uppercase tracking-widest text-ink-muted mt-0.5">
            Personal Atlas Register
          </span>
        </div>

        {/* Catalog Card Container */}
        <div className="catalog-card p-8 bg-paper-surface shadow-catalog border border-rule">
          {children}
        </div>
      </div>
    </div>
  );
}
