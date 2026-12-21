-- Deletes every TrimTime table so schema.sql can be run fresh. This erases all data.
drop table if exists messages, offers, waitlist, appointments, customers, time_off, barbers, services, users, invoices, branches, settings cascade;
