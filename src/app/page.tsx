import { Show, SignInButton } from "@clerk/nextjs";
import { fetchQuery } from "convex/nextjs";
import Link from "next/link";
import { api } from "@convex/_generated/api";
import { CATEGORY_LABELS } from "@convex/model/domain";
import { Badge } from "@/shared/ui/Badge";
import { EmptyState } from "@/shared/ui/States";

// Rendered per request so the list reflects the current listings.
export const dynamic = "force-dynamic";

const primaryCta =
  "inline-flex rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-800";

export default async function LandingPage() {
  // Public query: name and category only, no owner details.
  const tools = await fetchQuery(api.tools.listPublic, {});
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
        <span className="font-semibold tracking-tight">
          Lend<span className="text-emerald-700">Loop</span>
        </span>
        <Show when="signed-in">
          <Link href="/tools" className="text-sm font-medium text-emerald-700 hover:underline">
            Open the board →
          </Link>
        </Show>
      </header>

      <main className="mx-auto max-w-5xl px-4">
        <section className="py-16 sm:py-24">
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Borrow what you need. Lend what you don&apos;t.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-stone-600">
            LendLoop is the tool shed your whole street shares. List the drill you use twice a year,
            borrow the tent for one weekend, and get a friendly nudge when it&apos;s time to give it
            back.
          </p>
          <div className="mt-8">
            <Show when="signed-out">
              <SignInButton mode="modal" forceRedirectUrl="/tools">
                <button type="button" className={primaryCta}>
                  Sign in to lend or borrow
                </button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <Link href="/tools" className={primaryCta}>
                Go to the board
              </Link>
            </Show>
          </div>
        </section>

        <section aria-labelledby="available-heading" className="pb-24">
          <h2
            id="available-heading"
            className="mb-4 text-sm font-semibold tracking-wide text-stone-500 uppercase"
          >
            Available in the neighborhood
          </h2>
          {tools.length === 0 ? (
            <EmptyState title="Nothing listed yet">
              Sign in and be the first to lend something.
            </EmptyState>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <li
                  key={tool._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3"
                >
                  <span className="font-medium text-stone-800">{tool.name}</span>
                  <Badge>{CATEGORY_LABELS[tool.category]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>

      <footer className="border-t border-stone-200 py-6 text-center text-xs text-stone-500">
        LendLoop is a fictional demo app.
      </footer>
    </div>
  );
}
