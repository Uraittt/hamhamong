-- =====================================================================
-- 햄하몽 준비물 담당 "모두": 모두가 각자 챙기는 준비물  (데이터 구조 1.4)
--
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--         실수로 두 번 실행해도 괜찮아요.
--         실행 전에 새 앱이 먼저 배포돼도 다른 기능은 그대로 돌아가요.
--         (담당 고르기 창에 '모두'만 안 보여요)
--
-- 바뀌는 것
--   1) 준비물에 assign_all(담당 = 모두) 칸 추가. 켜져 있으면 assignee는 비워요
--   2) 새 표 checklist_checks: '모두' 준비물을 누가 챙겼는지 (한 사람에 한 줄)
--        보기   = 그 여행의 멤버
--        체크·해제 = 본인 것만
--   3) 멤버가 여행에서 나가면 그 사람의 체크도 지워요
--   4) 실시간 반영에 새 표 추가 (다른 폰에서 체크하면 바로 보이게)
-- =====================================================================


-- 1. 준비물: 담당 = 모두 -------------------------------------------------

alter table public.checklist_items
  add column if not exists assign_all boolean not null default false;


-- 2. '모두' 준비물의 사람별 체크 ------------------------------------------

create table if not exists public.checklist_checks (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.checklist_items (id) on delete cascade,
  trip_id    uuid not null references public.trips (id) on delete cascade,  -- 실시간 구독·보안 규칙용
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (item_id, user_id)
);

create index if not exists checklist_checks_trip_idx on public.checklist_checks (trip_id);

alter table public.checklist_checks enable row level security;

revoke all on public.checklist_checks from anon;
grant select, insert, delete on public.checklist_checks to authenticated;

drop policy if exists "checklist_checks: 멤버 보기" on public.checklist_checks;
drop policy if exists "checklist_checks: 내 체크 만들기" on public.checklist_checks;
drop policy if exists "checklist_checks: 내 체크 지우기" on public.checklist_checks;

create policy "checklist_checks: 멤버 보기" on public.checklist_checks
  for select to authenticated
  using (public.is_trip_member(trip_id));
-- 본인 체크만, 그리고 그 준비물이 정말 그 여행 것일 때만
create policy "checklist_checks: 내 체크 만들기" on public.checklist_checks
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.is_trip_member(trip_id)
    and exists (select 1 from public.checklist_items i where i.id = item_id and i.trip_id = checklist_checks.trip_id)
  );
create policy "checklist_checks: 내 체크 지우기" on public.checklist_checks
  for delete to authenticated
  using (user_id = (select auth.uid()));


-- 3. 여행에서 나가면 그 사람의 체크 지우기 ---------------------------------

create or replace function public.clear_checks_on_leave()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.checklist_checks
  where trip_id = old.trip_id and user_id = old.user_id;
  return old;
end;
$$;

revoke execute on function public.clear_checks_on_leave() from public, anon, authenticated;

drop trigger if exists on_member_left_clear_checks on public.trip_members;
create trigger on_member_left_clear_checks
  after delete on public.trip_members
  for each row execute function public.clear_checks_on_leave();


-- 4. 실시간 반영 ---------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'checklist_checks'
  ) then
    alter publication supabase_realtime add table public.checklist_checks;
  end if;
end;
$$;
