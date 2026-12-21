// Privacy notice under the Data Privacy Act of 2012 (Republic Act No. 10173).
// Sample text for the school prototype: a real shop should have it reviewed and
// fill in its own Data Protection Officer details.

import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Privacy notice · TrimTime" };

export default function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto max-w-2xl px-6 py-5">
          <Link href="/">
            <Logo />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-6 px-6 py-10 text-sm leading-relaxed">
        <div>
          <p className="text-muted">Data Privacy Act of 2012 (RA 10173)</p>
          <h1 className="font-display text-4xl">Privacy notice</h1>
        </div>
        <Block title="What we collect">Your name, mobile number (or Messenger contact), the language you prefer, your bookings, and the messages you send and receive about them.</Block>
        <Block title="Why we collect it">
          Only to manage your appointments: to confirm your booking, send reminders, offer you a freed slot if you are on the waitlist, and keep a record of your visits for the loyalty card. We
          do not sell your data or send you advertising.
        </Block>
        <Block title="Who can see it">The shop owner and staff. Text messages are delivered through an SMS provider (Semaphore), which receives your number and the message text only to deliver it.</Block>
        <Block title="How long we keep it">While you are a customer. If you have not booked for 2 years, or you ask us to, we erase your data.</Block>
        <Block title="Your rights">
          You have the right to be informed, to access your data, to correct it, to object, and to have it erased. To use these rights, ask the staff at the shop or contact our Data Protection
          Officer below. You can also file a complaint with the National Privacy Commission (privacy.gov.ph).
        </Block>
        <Block title="Data Protection Officer">
          Sample DPO, Kanto Cuts (demo) · dpo@kantocuts.test
          <span className="mt-1 block text-xs text-muted">This is sample contact information for the school prototype.</span>
        </Block>
        <p>
          <Link href="/book" className="font-medium text-brand hover:underline">
            ← Back to booking
          </Link>
        </p>
      </main>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="mb-1.5 font-semibold">{title}</h2>
      <p className="text-muted">{children}</p>
    </section>
  );
}
