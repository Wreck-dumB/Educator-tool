import Link from "next/link";
import NotFoundSuggestions from "./NotFoundSuggestions";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-6 text-center">
      <div className="mb-6 text-6xl">🔍</div>
      <h1 className="font-display text-4xl font-semibold text-coral-dark">Page not found</h1>
      <p className="mt-3 max-w-sm text-ink/70">
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <NotFoundSuggestions />
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/dashboard"
          className="rounded-full bg-coral-dark px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-coral-deep"
        >
          Staff home
        </Link>
        <Link
          href="/parent"
          className="rounded-full border border-coral px-6 py-3 text-sm font-semibold text-coral-dark hover:bg-coral-light"
        >
          Family home
        </Link>
      </div>
      <p className="mt-6 text-xs text-ink/70">Tip: in the staff app, press Ctrl+K to jump to any tool.</p>
    </div>
  );
}
