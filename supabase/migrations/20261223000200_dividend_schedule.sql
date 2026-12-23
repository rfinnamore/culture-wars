-- Separate file: pg_cron exists on Supabase but not in the local test database.
create extension if not exists pg_cron;
select cron.schedule('pay-dividends', '5 0 * * *', 'select private.pay_dividends()');
