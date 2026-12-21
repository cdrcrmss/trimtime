// Shapes of the rows stored in each table. They match supabase/schema.sql.

export type Channel = "sms" | "messenger";
export type Language = "en" | "tl" | "ilo";
export type Role = "owner" | "staff";

export type Branch = {
  id: string;
  name: string; // e.g. "Cubao"
  address: string;
  phone: string;
  active: boolean;
};

export type Service = {
  id: string;
  name: string;
  duration_min: number;
  price: number; // pesos
  active: boolean;
};

/** Working hours per weekday ("0" = Sunday ... "6" = Saturday). null = day off. */
export type WorkingHours = Record<string, { start: string; end: string } | null>;

export type Barber = {
  id: string;
  branch_id: string;
  name: string;
  specialty: string;
  working_hours: WorkingHours;
  active: boolean;
};

/** A day off. barber_id set = that barber only; else branch_id set = whole branch; else every branch. */
export type TimeOff = {
  id: string;
  date: string; // YYYY-MM-DD, Manila time
  barber_id: string | null;
  branch_id: string | null;
  reason: string;
};

export type Customer = {
  id: string;
  code: string; // participant-style code like C01, used in reports instead of names
  name: string;
  phone: string | null; // walk-ins may give no number
  channel: Channel;
  language: Language;
  notes: string;
  consent_at: string | null; // when they agreed to the privacy notice
  rewards_redeemed: number; // loyalty rewards already used
  created_at: string;
};

export type AppointmentStatus = "booked" | "confirmed" | "cancelled" | "completed" | "no_show";
export type Source = "online" | "waitlist" | "walk_in" | "phone";
export type DepositStatus = "none" | "pending" | "paid" | "applied" | "forfeited";

export type Appointment = {
  id: string;
  branch_id: string;
  customer_id: string;
  barber_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  source: Source;
  manage_token: string; // secret for the customer's "manage my booking" link
  deposit_status: DepositStatus;
  deposit_amount: number;
  confirmed_at: string | null;
  reminder_first_at: string | null;
  reminder_second_at: string | null;
  created_at: string;
};

export type WaitlistEntry = {
  id: string;
  branch_id: string;
  customer_id: string;
  service_id: string;
  barber_id: string | null; // null = any barber at the branch
  date: string; // YYYY-MM-DD in Manila time
  status: "waiting" | "filled" | "removed";
  created_at: string;
};

export type Offer = {
  id: string;
  waitlist_id: string;
  customer_id: string;
  barber_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  status: "pending" | "accepted" | "taken" | "declined" | "expired";
  expires_at: string;
  created_at: string;
};

export type MessageKind =
  | "confirmation"
  | "reminder"
  | "offer"
  | "waitlist"
  | "reply"
  | "deposit"
  | "change"
  | "inbound";

export type Message = {
  id: string;
  customer_id: string;
  appointment_id: string | null;
  direction: "out" | "in";
  channel: Channel;
  kind: MessageKind;
  body: string;
  status: "sent" | "failed" | "received";
  error: string | null;
  segments: number; // SMS parts (160 characters each); 0 for Messenger
  cost: number; // pesos
  created_at: string;
};

export type User = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  branch_id: string | null; // staff can be tied to one branch
  active: boolean;
  created_at: string;
};

export type Invoice = {
  id: string;
  period: string; // e.g. "2026-12"
  plan: string;
  amount: number;
  status: "unpaid" | "paid";
  paid_via: "gcash" | "maya" | null;
  paid_at: string | null;
  created_at: string;
};

export type Setting = {
  id: string;
  value: string;
};

export type Tables = {
  branches: Branch;
  services: Service;
  barbers: Barber;
  time_off: TimeOff;
  customers: Customer;
  appointments: Appointment;
  waitlist: WaitlistEntry;
  offers: Offer;
  messages: Message;
  users: User;
  invoices: Invoice;
  settings: Setting;
};

export type TableName = keyof Tables;

/** Statuses that hold a slot on the barber's schedule. */
export const ACTIVE_STATUSES: AppointmentStatus[] = ["booked", "confirmed"];
