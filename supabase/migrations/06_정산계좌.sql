-- =====================================================================
-- 햄하몽 정산 계좌: 받을 계좌를 저장해서 [복사] 버튼으로 보내기  (데이터 구조 1.1)
--
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--         실수로 두 번 실행해도 괜찮아요.
--         실행 전에 새 앱이 먼저 배포돼도 다른 기능은 그대로 돌아가요.
--         (정산 계좌 화면만 "아직 준비 중"이라고 보여요)
--
-- 새로 생기는 표 2개 (예금주 조회는 하지 않아요: 무료 방법이 없어서. 대신 저장 전 확인 단계)
--   1) bank_accounts       : 내 기본 정산 계좌 (한 사람에 하나)
--        보기   = 본인 + 나와 같은 여행에 있는 사람
--        고치기 = 본인만
--   2) trip_bank_accounts  : 이 여행에서만 받을 계좌 (직접 입력)
--        보기   = 그 여행의 멤버만
--        고치기 = 본인만 (그리고 그 여행 멤버여야 함)
--
-- 계좌번호는 DB 보안 규칙(RLS)으로 위 사람들만 볼 수 있어요. 따로 암호화하지는 않아요.
-- =====================================================================


-- 1. 내 기본 정산 계좌 -------------------------------------------------

create table if not exists public.bank_accounts (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  bank       text not null check (char_length(bank) between 1 and 30),
  number     text not null check (number ~ '^[0-9-]{6,30}$'),   -- 숫자와 - 만
  holder     text not null check (char_length(holder) between 1 and 30),
  updated_at timestamptz not null default now()
);

-- 2. 이 여행에서만 받을 계좌 -------------------------------------------

create table if not exists public.trip_bank_accounts (
  trip_id    uuid not null references public.trips (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  bank       text not null check (char_length(bank) between 1 and 30),
  number     text not null check (number ~ '^[0-9-]{6,30}$'),
  holder     text not null check (char_length(holder) between 1 and 30),
  updated_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

-- 3. 보안 규칙 ---------------------------------------------------------

alter table public.bank_accounts      enable row level security;
alter table public.trip_bank_accounts enable row level security;

revoke all on public.bank_accounts, public.trip_bank_accounts from anon;
grant select, insert, update, delete on public.bank_accounts, public.trip_bank_accounts to authenticated;

drop policy if exists "bank_accounts: 나와 함께하는 사람 보기" on public.bank_accounts;
drop policy if exists "bank_accounts: 내 것 만들기" on public.bank_accounts;
drop policy if exists "bank_accounts: 내 것 고치기" on public.bank_accounts;
drop policy if exists "bank_accounts: 내 것 지우기" on public.bank_accounts;

create policy "bank_accounts: 나와 함께하는 사람 보기" on public.bank_accounts
  for select to authenticated
  using (user_id = (select auth.uid()) or public.shares_trip_with(user_id));
create policy "bank_accounts: 내 것 만들기" on public.bank_accounts
  for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "bank_accounts: 내 것 고치기" on public.bank_accounts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "bank_accounts: 내 것 지우기" on public.bank_accounts
  for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "trip_bank_accounts: 멤버 보기" on public.trip_bank_accounts;
drop policy if exists "trip_bank_accounts: 내 것 만들기" on public.trip_bank_accounts;
drop policy if exists "trip_bank_accounts: 내 것 고치기" on public.trip_bank_accounts;
drop policy if exists "trip_bank_accounts: 내 것 지우기" on public.trip_bank_accounts;

create policy "trip_bank_accounts: 멤버 보기" on public.trip_bank_accounts
  for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "trip_bank_accounts: 내 것 만들기" on public.trip_bank_accounts
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy "trip_bank_accounts: 내 것 고치기" on public.trip_bank_accounts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy "trip_bank_accounts: 내 것 지우기" on public.trip_bank_accounts
  for delete to authenticated
  using (user_id = (select auth.uid()));
