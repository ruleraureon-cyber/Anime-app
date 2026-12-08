#!/usr/bin/env bash
# Applies the migration + seed to a throwaway local Postgres database (aura_test) and runs the RLS checks.
# Requires psql access to a local Postgres 15+ (e.g. PGUSER=postgres). Never point this at a real Supabase project.
set -euo pipefail
cd "$(dirname "$0")/.."
PSQL="psql -v ON_ERROR_STOP=1 -q"
$PSQL -d postgres < supabase/tests/supabase_stub.sql
$PSQL -d aura_test < supabase/migrations/20261208000000_init.sql
$PSQL -d aura_test -c "grant select, insert, update, delete on all tables in schema public, storage to authenticated, service_role; grant usage on all sequences in schema public to authenticated, service_role;"
$PSQL -d aura_test < supabase/seed.sql
$PSQL -d aura_test < supabase/tests/rls_test.sql 2>&1 | grep -E "ok:|PASSED|FAILED|ERROR"
