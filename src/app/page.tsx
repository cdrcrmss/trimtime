import { ArrowRight, BellRing, CalendarCheck2, RefreshCcw } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui";

const STEPS = [
  {
    icon: CalendarCheck2,
    title: "Customers book online",
    text: "Pick a service, a barber and a time in under a minute. A slot can never be booked twice.",
  },
  {
    icon: BellRing,
    title: "Reminders ask for a reply",
    text: "SMS or Messenger, 24 hours and 2 hours before. Customers reply YES to confirm or NO to cancel.",
  },
  {
    icon: RefreshCcw,
    title: "Cancelled slots refill themselves",
    text: "The freed slot is texted to the waitlist. The first to reply YES gets it, with no work for the staff.",
    accent: true,
  },
];

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          <Link href="/book" className="rounded-lg px-3 py-2 text-muted hover:text-ink">
            Booking page
          </Link>
          <Link href="/dashboard" className="rounded-lg bg-ink px-3.5 py-2 font-medium text-white hover:bg-black">
            Staff sign in
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        <section className="grid items-center gap-12 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <div>
            <p className="mb-4 text-sm font-medium text-brand">For small barbershops and salons</p>
            <h1 className="font-display text-5xl leading-[1.05] tracking-tight text-ink sm:text-6xl">
              An empty chair is lost income. Fill it.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
              TrimTime confirms every appointment by SMS or Messenger, reminds customers before they forget, and gives
              cancelled slots to the people waiting for one.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-3 text-sm font-medium text-white hover:bg-brand-hover"
              >
                Try booking a cut <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-5 py-3 text-sm font-medium hover:border-stone-300"
              >
                See the shop dashboard
              </Link>
            </div>
          </div>

          {/* A still picture of the waitlist at work, built from HTML instead of an image. */}
          <div className="relative mx-auto w-full max-w-sm">
            <div className="rounded-2xl border border-line bg-surface p-5 pb-12 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.25)]">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">Messages</p>
              <div className="mt-4 space-y-3 text-sm">
                <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-stone-100 px-3.5 py-2.5">
                  Good news! A slot just opened: Haircut with Mark, Fri 3:00 PM. Reply YES within 15 minutes to grab it.
                </div>
                <div className="ml-auto w-fit rounded-2xl rounded-br-md bg-brand px-3.5 py-2.5 text-white">Yes!</div>
                <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-stone-100 px-3.5 py-2.5">
                  You got it! Haircut with Mark, Fri 3:00 PM is confirmed. See you!
                </div>
              </div>
            </div>
            <div className="absolute -bottom-7 -left-6 rounded-xl border border-brass/30 bg-brass-soft px-4 py-3 shadow-lg">
              <p className="text-xs text-brass">Slot filled from waitlist</p>
              <p className="tabular text-lg font-semibold text-ink">+₱200 recovered</p>
            </div>
          </div>
        </section>

        <section className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text, accent }, i) => (
            <div key={title} className="bg-surface p-6">
              <div className="flex items-center gap-3">
                <span className={`grid size-9 place-items-center rounded-lg ${accent ? "bg-brass-soft text-brass" : "bg-brand-soft text-brand"}`}>
                  <Icon className="size-[18px]" />
                </span>
                <span className="tabular text-xs text-muted">Step {i + 1}</span>
              </div>
              <h2 className="mt-4 font-semibold">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-6 py-10 text-xs text-muted">
        School prototype. All shops, customers and phone numbers shown are sample data.
      </footer>
    </div>
  );
}
