-- Least-privilege roles, created once on first container start.
-- The app role has NO DDL rights: a SQL injection cannot alter the schema.
-- Passwords here are LOCAL DEVELOPMENT ONLY. Production uses a secret manager.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'tkm_app') then
    create role tkm_app login password 'tkm_app_dev' nosuperuser nocreatedb nocreaterole noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'tkm_readonly') then
    create role tkm_readonly login password 'tkm_readonly_dev' nosuperuser nocreatedb nocreaterole;
  end if;
end $$;

grant connect on database tkm to tkm_app, tkm_readonly;

-- The migrator owns nothing extra beyond its own login; schema objects are
-- created by it and then granted explicitly in database/schema.sql.
