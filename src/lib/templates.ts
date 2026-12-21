// Message wording in English, Tagalog and Ilocano. The owner can edit any of these in
// Settings > Messages; edits are saved in the shop config and used instead of these defaults.
// Words in {braces} are filled in when the message is sent.
// The Ilocano text should be checked by a native speaker before real use.

import type { Language } from "./types";

export const LANGUAGES: { id: Language; label: string }[] = [
  { id: "en", label: "English" },
  { id: "tl", label: "Tagalog" },
  { id: "ilo", label: "Ilocano" },
];

export const TEMPLATE_KEYS = [
  "confirmation",
  "reminder_first",
  "reminder_second",
  "reply_hint",
  "reply_confirmed",
  "reply_already",
  "reply_cancelled",
  "reply_unknown",
  "reply_none",
  "waitlist_joined",
  "waitlist_offer",
  "waitlist_won",
  "waitlist_taken",
  "waitlist_declined",
  "waitlist_late",
  "rescheduled",
  "deposit_request",
  "deposit_paid",
  "deposit_expired",
] as const;

export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

export const TEMPLATE_LABELS: Record<TemplateKey, string> = {
  confirmation: "Booking confirmation",
  reminder_first: "First reminder",
  reminder_second: "Second reminder",
  reply_hint: "\"Reply YES or NO\" line ({reply_hint})",
  reply_confirmed: "Customer confirmed",
  reply_already: "Already confirmed",
  reply_cancelled: "Customer cancelled",
  reply_unknown: "Reply not understood",
  reply_none: "Reply with no upcoming booking",
  waitlist_joined: "Joined the waitlist",
  waitlist_offer: "Waitlist: slot offer",
  waitlist_won: "Waitlist: got the slot",
  waitlist_taken: "Waitlist: someone was faster",
  waitlist_declined: "Waitlist: declined an offer",
  waitlist_late: "Waitlist: replied too late",
  rescheduled: "Rescheduled",
  deposit_request: "Deposit requested",
  deposit_paid: "Deposit received",
  deposit_expired: "Deposit not paid, slot released",
};

export const PLACEHOLDERS =
  "{name} {service} {barber} {shop} {date} {time} {link} {book_link} {minutes} {amount} {reply_hint}";

export const DEFAULT_TEMPLATES: Record<Language, Record<TemplateKey, string>> = {
  en: {
    confirmation: "Hi {name}! Your {service} with {barber} at {shop} is booked for {date}, {time}. {reply_hint} Manage: {link}",
    reminder_first: "Reminder: your {service} at {shop} is on {date}, {time}. {reply_hint} Manage: {link}",
    reminder_second: "Reminder: your {service} at {shop} is coming up, {date} at {time}. {reply_hint}",
    reply_hint: "Reply YES to confirm or NO to cancel.",
    reply_confirmed: "Confirmed! See you on {date}, {time}.",
    reply_already: "You're already confirmed for {date}, {time}. See you!",
    reply_cancelled: "Your appointment on {date}, {time} is cancelled. Thanks for telling us early, it lets another customer take the slot.",
    reply_unknown: "Sorry, we didn't get that. Reply YES to confirm or NO to cancel your appointment on {date}, {time}.",
    reply_none: "Thanks for your message! You have no upcoming appointment. Book anytime: {book_link}",
    waitlist_joined: "Hi {name}! You're on the {shop} waitlist for {service} on {date}. We'll text you the moment a slot opens.",
    waitlist_offer: "Good news! A slot just opened: {service} with {barber}, {date}, {time}. Reply YES within {minutes} minutes to grab it. First to reply gets it.",
    waitlist_won: "You got it! {service} with {barber}, {date}, {time} is confirmed. See you!",
    waitlist_taken: "Sorry, the {time} slot was taken by someone who replied first. You're still on the waitlist.",
    waitlist_declined: "No problem. You're still on the waitlist, and we'll text you if another slot opens.",
    waitlist_late: "Sorry, that slot has already been filled. You're still on the waitlist for {date}, and we'll text you if another one opens.",
    rescheduled: "Your appointment is moved to {date}, {time} with {barber}. Manage: {link}",
    deposit_request: "Hi {name}! To hold your {service} on {date}, {time}, please pay a ₱{amount} deposit: {link}",
    deposit_paid: "Deposit of ₱{amount} received. Your appointment on {date}, {time} is confirmed.",
    deposit_expired: "Your booking on {date}, {time} was released because the deposit wasn't paid. You can book again anytime: {book_link}",
  },
  tl: {
    confirmation: "Hi {name}! Naka-book ka na para sa {service} kay {barber} sa {shop} sa {date}, {time}. {reply_hint} Ayusin dito: {link}",
    reminder_first: "Paalala: ang {service} mo sa {shop} ay sa {date}, {time}. {reply_hint} Ayusin dito: {link}",
    reminder_second: "Paalala: malapit na ang {service} mo sa {shop}, {date} nang {time}. {reply_hint}",
    reply_hint: "I-reply ang OO para kumpirmahin o HINDI para i-cancel.",
    reply_confirmed: "Kumpirmado! Kita-kits sa {date}, {time}.",
    reply_already: "Kumpirmado ka na para sa {date}, {time}. Kita-kits!",
    reply_cancelled: "Na-cancel na ang appointment mo sa {date}, {time}. Salamat sa maagang pagsabi, may ibang customer na makakakuha ng slot.",
    reply_unknown: "Pasensya, hindi namin naintindihan. I-reply ang OO para kumpirmahin o HINDI para i-cancel ang appointment mo sa {date}, {time}.",
    reply_none: "Salamat sa mensahe! Wala kang paparating na appointment. Mag-book anumang oras: {book_link}",
    waitlist_joined: "Hi {name}! Nasa waitlist ka na ng {shop} para sa {service} sa {date}. Ite-text ka namin agad kapag may bakanteng slot.",
    waitlist_offer: "Magandang balita! May bakanteng slot: {service} kay {barber}, {date}, {time}. I-reply ang OO sa loob ng {minutes} minuto para makuha ito. Ang unang sumagot ang makakakuha.",
    waitlist_won: "Sa iyo na! Kumpirmado ang {service} kay {barber}, {date}, {time}. Kita-kits!",
    waitlist_taken: "Pasensya, may naunang sumagot para sa {time} na slot. Nasa waitlist ka pa rin.",
    waitlist_declined: "Walang problema. Nasa waitlist ka pa rin, at ite-text ka namin kung may bakante ulit.",
    waitlist_late: "Pasensya, napuno na ang slot na iyon. Nasa waitlist ka pa rin para sa {date}, at ite-text ka namin kung may bakante ulit.",
    rescheduled: "Nailipat na ang appointment mo sa {date}, {time} kay {barber}. Ayusin dito: {link}",
    deposit_request: "Hi {name}! Para ma-hold ang {service} mo sa {date}, {time}, magbayad ng ₱{amount} na deposit: {link}",
    deposit_paid: "Natanggap na ang ₱{amount} na deposit. Kumpirmado ang appointment mo sa {date}, {time}.",
    deposit_expired: "Na-release ang booking mo sa {date}, {time} dahil hindi nabayaran ang deposit. Puwede kang mag-book ulit anumang oras: {book_link}",
  },
  ilo: {
    confirmation: "Kablaaw {name}! Naka-book ka para iti {service} ken ni {barber} idiay {shop} iti {date}, {time}. {reply_hint} Ibaliwan ditoy: {link}",
    reminder_first: "Palagip: ti {service} mo idiay {shop} ket iti {date}, {time}. {reply_hint} Ibaliwan ditoy: {link}",
    reminder_second: "Palagip: asidegen ti {service} mo idiay {shop}, {date} iti {time}. {reply_hint}",
    reply_hint: "Sungbatan ti WEN tapno makumpirma wenno SAAN tapno ma-cancel.",
    reply_confirmed: "Nakumpirma! Agkitatanto iti {date}, {time}.",
    reply_already: "Nakumpirma kan para iti {date}, {time}. Agkitatanto!",
    reply_cancelled: "Na-cancel ti appointment mo iti {date}, {time}. Agyamankami ta nasapa ti panangibagam, tapno sabali a customer ti makaala iti slot.",
    reply_unknown: "Pakawan, saanmi a naawatan. Sungbatan ti WEN tapno makumpirma wenno SAAN tapno ma-cancel ti appointment mo iti {date}, {time}.",
    reply_none: "Agyamankami iti mensahem! Awan ti sumaruno nga appointment mo. Ag-book iti aniaman nga oras: {book_link}",
    waitlist_joined: "Kablaaw {name}! Adda ka iti waitlist ti {shop} para iti {service} iti {date}. I-text-mi ka a dagus no adda bakante a slot.",
    waitlist_offer: "Naimbag a damag! Adda bakante a slot: {service} ken ni {barber}, {date}, {time}. Sungbatan ti WEN iti uneg ti {minutes} a minuto tapno maalam. Ti immuna a sumungbat ti makaala.",
    waitlist_won: "Kukuam en! Nakumpirma ti {service} ken ni {barber}, {date}, {time}. Agkitatanto!",
    waitlist_taken: "Pakawan, adda immuna a simmungbat para iti {time} a slot. Adda ka latta iti waitlist.",
    waitlist_declined: "Awan problema. Adda ka latta iti waitlist, ket i-text-mi ka no adda manen bakante.",
    waitlist_late: "Pakawan, napnon dayta a slot. Adda ka latta iti waitlist para iti {date}, ket i-text-mi ka no adda manen bakante.",
    rescheduled: "Naiyakar ti appointment mo iti {date}, {time} ken ni {barber}. Ibaliwan ditoy: {link}",
    deposit_request: "Kablaaw {name}! Tapno maidulin ti {service} mo iti {date}, {time}, bayadam ti ₱{amount} a deposit: {link}",
    deposit_paid: "Naawat ti ₱{amount} a deposit. Nakumpirma ti appointment mo iti {date}, {time}.",
    deposit_expired: "Nairelease ti booking mo iti {date}, {time} gapu ta saan a nabayadan ti deposit. Mabalinmo ti ag-book manen: {book_link}",
  },
};

/** Fills in a template. Unknown {words} are left as they are. */
export function fillTemplate(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match)).replace(/\s{2,}/g, " ").trim();
}
