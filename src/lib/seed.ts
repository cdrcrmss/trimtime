// Sample data for the demo. All names, numbers and addresses are made up (the rubric says
// to use sample data, never real customers). Dates are built around "now", so the demo
// always has a 60-day history, a busy tomorrow, and a fully booked day after that.
//
// History: the first 30 days are "before TrimTime" (no reminders, about 1 in 5 no-shows),
// the last 30 days are "after" (reminders on, far fewer no-shows), so the before/after
// report has something to compare.
//
// Demo sign-ins (also listed in the README):
//   owner@kantocuts.test / owner1234  (owner: everything)
//   staff@kantocuts.test / staff1234  (staff: Cubao branch, no settings or reports)

import { randomBytes } from "node:crypto";
import { hashPassword } from "./auth";
import { now } from "./clock";
import { DEFAULT_CONFIG } from "./config";
import { clearAll, insert, insertMany, newId } from "./store";
import { DEFAULT_TEMPLATES, fillTemplate, type TemplateKey } from "./templates";
import { addDays, DAY, fmtDay, fmtTime, fromManila, HOUR, manilaDate, MINUTE } from "./time";
import type {
  Appointment,
  AppointmentStatus,
  Barber,
  Branch,
  Customer,
  Invoice,
  Language,
  Message,
  Service,
  TimeOff,
  WorkingHours,
} from "./types";

const BRANCHES: Branch[] = [
  { id: "cubao", name: "Cubao", address: "Sample St., Cubao, Quezon City", phone: "0917 000 2001", active: true },
  { id: "marikina", name: "Marikina", address: "Sample Ave., Marikina City", phone: "0917 000 2002", active: true },
];

const SERVICES: Service[] = [
  { id: "haircut", name: "Haircut", duration_min: 30, price: 200, active: true },
  { id: "haircut-shave", name: "Haircut + Shave", duration_min: 60, price: 350, active: true },
  { id: "beard", name: "Beard Trim", duration_min: 30, price: 150, active: true },
  { id: "kids", name: "Kids Haircut", duration_min: 30, price: 150, active: true },
  { id: "color", name: "Hair Color", duration_min: 90, price: 800, active: true },
];

/** Same hours every working day; `off` lists rest days (0 = Sunday). */
function hours(start: string, end: string, off: number[]): WorkingHours {
  return Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), off.includes(d) ? null : { start, end }]));
}

const BARBERS: Barber[] = [
  { id: "mark", branch_id: "cubao", name: "Mark", specialty: "Fades and tapers", working_hours: hours("10:00", "19:00", [1]), active: true },
  { id: "jun", branch_id: "cubao", name: "Jun", specialty: "Classic cuts and shaves", working_hours: hours("10:00", "19:00", [2]), active: true },
  { id: "rico", branch_id: "cubao", name: "Rico", specialty: "Hair color", working_hours: hours("11:00", "20:00", [3]), active: true },
  { id: "paolo", branch_id: "marikina", name: "Paolo", specialty: "Kids and family cuts", working_hours: hours("10:00", "19:00", [4]), active: true },
  { id: "leo", branch_id: "marikina", name: "Leo", specialty: "Beard styling", working_hours: hours("10:00", "19:00", [0]), active: true },
];

const NAMES: [string, Language][] = [
  ["Ana Reyes", "en"], ["Ben Cruz", "tl"], ["Carlo Santos", "tl"], ["Dana Lim", "en"], ["Enzo Garcia", "tl"],
  ["Faith Tan", "en"], ["Gino Flores", "ilo"], ["Hana Dizon", "en"], ["Ivan Torres", "tl"], ["Jade Mendoza", "en"],
  ["Kiko Navarro", "tl"], ["Lara Aquino", "ilo"], ["Migo Bautista", "tl"], ["Nina Castro", "en"], ["Oscar Villanueva", "ilo"],
  ["Pia Ramirez", "tl"], ["Quino Dela Rosa", "en"], ["Rina Pascual", "tl"], ["Sam Lopez", "en"], ["Tess Manalo", "ilo"],
  ["Uly Gonzales", "tl"], ["Vince Salazar", "en"], ["Wena Ocampo", "ilo"], ["Xian Tolentino", "tl"],
];
const NOTES: Record<number, string> = {
  0: "Prefers a low fade. Usually books Saturdays.",
  3: "Sensitive scalp: use the mild shampoo.",
  6: "Brings his son for a kids cut every month.",
  13: "Likes Jun. Chatty, give a few extra minutes.",
};
/** Names for the occasional customers (C25 onward), combined to make ~580 sample people. */
const FIRST = ["Aldo", "Bea", "Cris", "Dino", "Ella", "Fritz", "Gab", "Hazel", "Iggy", "Joy", "Karl", "Liza", "Mon", "Nico", "Odette", "Paul", "Rhea", "Santi", "Toni", "Vic", "Yna", "Zed", "Andre", "Bianca"];
const LAST = ["Abad", "Bernardo", "Cabrera", "Domingo", "Esguerra", "Fajardo", "Galang", "Hernandez", "Ignacio", "Javier", "Katigbak", "Lacson", "Macaraeg", "Nepomuceno", "Ortiz", "Perez", "Quiambao", "Rivera", "Soriano", "Tuazon", "Umali", "Valdez", "Yap", "Zamora"];
const OCCASIONAL = 580;

/** C05 has a history of no-shows, so booking with that number shows the deposit rule. */
const FLAKY = 4;
/** C22 and C23 start on the waitlist and are kept off the schedule. */
const WAITLISTERS = [21, 22];

/** Same "random" numbers every reset, so the demo is predictable. */
function seededRandom(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

export async function resetDemoData(): Promise<void> {
  await clearAll(); // also resets the demo clock to real time
  const current = await now();
  const today = manilaDate(current);
  const goLive = addDays(today, -30);
  const rand = seededRandom(7);

  // ---------- Shop setup ----------
  await insertMany("branches", BRANCHES);
  await insertMany("services", SERVICES);
  await insertMany("barbers", BARBERS);

  const timeOff: TimeOff[] = [];
  for (const [mmdd, reason] of [["12-25", "Christmas Day"], ["12-30", "Rizal Day"], ["01-01", "New Year's Day"]]) {
    for (const year of [Number(today.slice(0, 4)), Number(today.slice(0, 4)) + 1]) {
      const date = `${year}-${mmdd}`;
      if (date >= addDays(today, -60) && date <= addDays(today, 60)) {
        timeOff.push({ id: newId(), date, barber_id: null, branch_id: null, reason });
      }
    }
  }
  timeOff.push({ id: newId(), date: addDays(today, 5), barber_id: "mark", branch_id: null, reason: "Family event" });
  await insertMany("time_off", timeOff);

  await insert("settings", {
    id: "config",
    value: JSON.stringify({ ...DEFAULT_CONFIG, goLiveDate: goLive }),
  });

  await insertMany("users", [
    { id: "user-owner", name: "Owner (demo)", email: "owner@kantocuts.test", password_hash: hashPassword("owner1234"), role: "owner", branch_id: null, active: true, created_at: current.toISOString() },
    { id: "user-staff", name: "Front desk (demo)", email: "staff@kantocuts.test", password_hash: hashPassword("staff1234"), role: "staff", branch_id: "cubao", active: true, created_at: current.toISOString() },
  ]);

  // ---------- Customers ----------
  const people: [string, Language][] = [
    ...NAMES,
    ...Array.from({ length: OCCASIONAL }, (_, i): [string, Language] => [
      `${FIRST[i % FIRST.length]} ${LAST[(i * 7 + Math.floor(i / FIRST.length)) % LAST.length]}`,
      (["tl", "tl", "en", "ilo"] as const)[i % 4],
    ]),
  ];
  const customers: Customer[] = people.map(([name, language], i) => ({
    id: newId(),
    code: `C${String(i + 1).padStart(2, "0")}`,
    name,
    phone: `0917000${String(1001 + i).padStart(4, "0")}`,
    channel: i % 3 === 2 ? "messenger" : "sms",
    language,
    notes: NOTES[i] ?? "",
    consent_at: new Date(current.getTime() - 61 * DAY).toISOString(),
    rewards_redeemed: 0,
    created_at: new Date(current.getTime() - 61 * DAY).toISOString(),
  }));
  await insertMany("customers", customers);
  // Named regulars (C01-C24) come often and rarely miss; everyone else comes now and then.
  // That keeps each person's visit and no-show counts realistic.
  const regulars = customers.slice(0, NAMES.length).filter((_, i) => i !== FLAKY && !WAITLISTERS.includes(i));
  const occasional = customers.slice(NAMES.length);
  const isRegular = new Set(regulars.map((c) => c.id));
  const pick = () =>
    rand() < 0.12 ? regulars[Math.floor(rand() * regulars.length)] : occasional[Math.floor(rand() * occasional.length)];

  // ---------- Appointments and messages ----------
  const appointments: Appointment[] = [];
  const messages: Message[] = [];
  let flakyNoShows = 0;

  const offDay = (b: Barber, date: string) =>
    timeOff.some((t) => t.date === date && (t.barber_id === b.id || (t.barber_id === null && (t.branch_id === null || t.branch_id === b.branch_id))));

  function body(c: Customer, key: TemplateKey, a: Appointment, service: Service, barber: Barber) {
    const t = DEFAULT_TEMPLATES[c.language];
    const branch = BRANCHES.find((x) => x.id === barber.branch_id)!;
    return fillTemplate(t[key], {
      name: c.name.split(" ")[0],
      service: service.name,
      barber: barber.name,
      shop: `${DEFAULT_CONFIG.shopName} ${branch.name}`,
      date: fmtDay(a.starts_at),
      time: fmtTime(a.starts_at),
      link: `http://localhost:3000/a/${a.manage_token}`,
      reply_hint: t.reply_hint,
    });
  }

  function addMessage(c: Customer, a: Appointment, kind: Message["kind"], text: string, at: Date) {
    const segments = c.channel === "sms" ? Math.max(1, Math.ceil(text.length / 160)) : 0;
    const failed = rand() < 0.02;
    messages.push({
      id: newId(),
      customer_id: c.id,
      appointment_id: a.id,
      direction: "out",
      channel: c.channel,
      kind,
      body: text,
      status: failed ? "failed" : "sent",
      error: failed ? "Semaphore 500: carrier temporarily unavailable" : null,
      segments,
      cost: segments * DEFAULT_CONFIG.smsCost,
      created_at: at.toISOString(),
    });
  }

  for (let d = -60; d <= 6; d++) {
    const date = addDays(today, d);
    const afterGoLive = date >= goLive;
    for (const barber of BARBERS) {
      const shift = barber.working_hours[String(fromManila(date, "12:00").getUTCDay())];
      if (!shift || offDay(barber, date)) continue;

      // How busy the day is.
      const full = d === 2 && barber.branch_id === "cubao";
      const fill = full ? 1 : d < 0 ? 0.45 : d === 0 ? 0.4 : d === 1 ? 0.35 : 0.12;
      const end = fromManila(date, shift.end).getTime();

      for (let t = fromManila(date, shift.start).getTime(); t < end; ) {
        if (!full && rand() > fill) {
          t += 30 * MINUTE;
          continue;
        }
        const service = full ? SERVICES[0] : SERVICES[[0, 0, 0, 1, 2, 3, 4][Math.floor(rand() * 7)]];
        if (t + service.duration_min * MINUTE > end) {
          t += 30 * MINUTE;
          continue;
        }
        const start = new Date(t);
        const finish = new Date(t + service.duration_min * MINUTE);
        t = finish.getTime();

        let customer = pick();
        let status: AppointmentStatus;
        if (finish <= current) {
          // In the past: how did it go?
          const noShowChance = (afterGoLive ? 0.07 : 0.2) * (isRegular.has(customer.id) ? 0.3 : 1.15);
          if (flakyNoShows < 3 && barber.id === "mark" && afterGoLive) {
            customer = customers[FLAKY];
            status = "no_show";
            flakyNoShows++;
          } else {
            status = rand() < noShowChance ? "no_show" : "completed";
          }
        } else {
          status = rand() < 0.5 ? "confirmed" : "booked";
        }

        const bookedAt = new Date(start.getTime() - (2 + Math.floor(rand() * 4)) * DAY);
        const reminded = afterGoLive && start <= current;
        const a: Appointment = {
          id: newId(),
          branch_id: barber.branch_id,
          customer_id: customer.id,
          barber_id: barber.id,
          service_id: service.id,
          starts_at: start.toISOString(),
          ends_at: finish.toISOString(),
          status,
          source: rand() < 0.12 ? "walk_in" : rand() < 0.1 ? "phone" : "online",
          manage_token: randomBytes(9).toString("base64url"),
          deposit_status: "none",
          deposit_amount: 0,
          confirmed_at: status === "confirmed" || (status === "completed" && afterGoLive) ? bookedAt.toISOString() : null,
          reminder_first_at: reminded ? new Date(start.getTime() - 24 * HOUR).toISOString() : null,
          reminder_second_at: reminded ? new Date(start.getTime() - 2 * HOUR).toISOString() : null,
          created_at: bookedAt.toISOString(),
        };
        appointments.push(a);

        // Message history exists only after the shop started using TrimTime.
        if (afterGoLive && bookedAt <= current && a.source !== "walk_in") {
          addMessage(customer, a, "confirmation", body(customer, "confirmation", a, service, barber), bookedAt);
          if (reminded) {
            addMessage(customer, a, "reminder", body(customer, "reminder_first", a, service, barber), new Date(start.getTime() - 24 * HOUR));
          }
        }
      }
    }
  }
  await insertMany("appointments", appointments);
  await insertMany("messages", messages);

  // ---------- Waitlist for the fully booked day ----------
  for (const [i, barber] of [[WAITLISTERS[0], null], [WAITLISTERS[1], "mark"]] as const) {
    await insert("waitlist", {
      id: newId(),
      branch_id: "cubao",
      customer_id: customers[i].id,
      service_id: "haircut",
      barber_id: barber,
      date: addDays(today, 2),
      status: "waiting",
      created_at: new Date(current.getTime() - DAY + i * MINUTE).toISOString(),
    });
  }

  // ---------- Subscription invoices (simulated GCash / Maya billing) ----------
  const invoices: Invoice[] = [-2, -1, 0].map((m) => {
    const d = new Date(current);
    d.setUTCMonth(d.getUTCMonth() + m);
    const period = d.toISOString().slice(0, 7);
    const paid = m < 0;
    return {
      id: newId(),
      period,
      plan: "Pro",
      amount: 699,
      status: paid ? "paid" : "unpaid",
      paid_via: paid ? (m === -2 ? "maya" : "gcash") : null,
      paid_at: paid ? new Date(`${period}-03T10:00:00+08:00`).toISOString() : null,
      created_at: new Date(`${period}-01T09:00:00+08:00`).toISOString(),
    };
  });
  await insertMany("invoices", invoices);
}
