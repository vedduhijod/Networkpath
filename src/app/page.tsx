"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth/client";

export default function HomePage() {
  const { user, isLoading } = useAuth();

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 bg-mesh pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-brand-500/[0.07] rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[400px] bg-accent-500/[0.05] rounded-full blur-[100px] pointer-events-none" />

      {/* Navigation */}
      <nav className="relative z-10 flex items-center justify-between max-w-7xl mx-auto px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 to-accent-500 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
              />
            </svg>
          </div>
          <span className="text-xl font-display font-bold text-white">
            NetworkPath
          </span>
        </div>

        <div className="flex items-center gap-3">
          {isLoading ? (
            <div className="w-20 h-10 rounded-xl bg-surface-200 animate-pulse" />
          ) : user ? (
            <Link
              href="/dashboard"
              className="btn-primary text-sm"
              id="nav-dashboard"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="btn-ghost text-sm"
                id="nav-login"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="btn-primary text-sm"
                id="nav-signup"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <main className="relative z-10 max-w-7xl mx-auto px-6">
        <div className="flex flex-col items-center text-center pt-20 pb-32">
          {/* Badge */}
          <div className="badge-brand text-sm mb-8 animate-fade-in">
            <svg
              className="w-3.5 h-3.5 mr-1.5"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z"
                clipRule="evenodd"
              />
            </svg>
            Privacy-first network analysis
          </div>

          {/* Heading */}
          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold leading-[1.1] tracking-tight mb-6 animate-slide-up max-w-4xl">
            Map Your Network.
            <br />
            <span className="gradient-text">Find Your Path.</span>
          </h1>

          {/* Subtitle */}
          <p className="text-lg sm:text-xl text-gray-400 max-w-2xl mb-10 animate-slide-up leading-relaxed">
            Import your LinkedIn connections export, explore your network as an
            interactive graph, and discover the shortest path to any professional
            introduction.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-4 animate-slide-up">
            <Link
              href="/signup"
              className="btn-primary text-base px-8 py-4 shadow-glow"
              id="hero-cta"
            >
              Start Mapping Your Network
              <svg
                className="w-5 h-5 ml-2"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
                />
              </svg>
            </Link>
            <Link href="#features" className="btn-ghost text-base">
              See how it works
            </Link>
          </div>

          {/* Trust bar */}
          <div className="mt-16 flex items-center gap-8 text-sm text-gray-500 animate-fade-in">
            <div className="flex items-center gap-2">
              <svg
                className="w-4 h-4 text-success-400"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              No scraping
            </div>
            <div className="flex items-center gap-2">
              <svg
                className="w-4 h-4 text-success-400"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              Your data stays private
            </div>
            <div className="flex items-center gap-2">
              <svg
                className="w-4 h-4 text-success-400"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clipRule="evenodd"
                />
              </svg>
              100% free
            </div>
          </div>
        </div>

        {/* Features Section */}
        <section id="features" className="pb-32">
          <div className="text-center mb-16">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mb-4">
              How It Works
            </h2>
            <p className="text-gray-400 text-lg max-w-2xl mx-auto">
              Three simple steps to unlock the power of your professional
              network
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                title: "Export Your Connections",
                description:
                  "Download your connections CSV from LinkedIn's Settings & Privacy → Data privacy → Get a copy of your data.",
                icon: (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                  />
                ),
                color: "from-brand-400 to-brand-600",
              },
              {
                step: "02",
                title: "Explore Your Graph",
                description:
                  "See your entire network as an interactive, filterable graph. Search by name, company, position, or relationship type.",
                icon: (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
                  />
                ),
                color: "from-accent-400 to-accent-600",
              },
              {
                step: "03",
                title: "Find Introduction Paths",
                description:
                  "Discover who can introduce you to your target connection and get AI-drafted outreach messages.",
                icon: (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"
                  />
                ),
                color: "from-brand-400 to-accent-500",
              },
            ].map((feature) => (
              <div
                key={feature.step}
                className="glass-card-hover p-8 group"
              >
                <div
                  className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300`}
                >
                  <svg
                    className="w-6 h-6 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.5}
                    stroke="currentColor"
                  >
                    {feature.icon}
                  </svg>
                </div>
                <div className="text-xs font-mono text-brand-400 mb-2">
                  {feature.step}
                </div>
                <h3 className="font-display text-xl font-semibold text-white mb-3">
                  {feature.title}
                </h3>
                <p className="text-gray-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="pb-32 text-center">
          <div className="glass-card p-12 sm:p-16 relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-brand-500/10 to-accent-500/10 pointer-events-none" />
            <div className="relative z-10">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mb-4">
                Ready to map your network?
              </h2>
              <p className="text-gray-400 text-lg mb-8 max-w-xl mx-auto">
                Join NetworkPath and turn your LinkedIn connections into a
                powerful, searchable professional network graph.
              </p>
              <Link
                href="/signup"
                className="btn-primary text-base px-8 py-4 shadow-glow"
                id="bottom-cta"
              >
                Get Started — It&apos;s Free
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-surface-200/50 py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-gray-500 text-sm">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-brand-400 to-accent-500 flex items-center justify-center">
              <svg
                className="w-3.5 h-3.5 text-white"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={2}
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5"
                />
              </svg>
            </div>
            NetworkPath © {new Date().getFullYear()}
          </div>
          <div className="text-gray-600 text-sm">
            No scraping. No unauthorized access. Your data, your control.
          </div>
        </div>
      </footer>
    </div>
  );
}
