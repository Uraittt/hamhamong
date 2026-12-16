-- =====================================================================
-- 햄하몽 손님 공유 링크  (2026-12-16)
--
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--         새 앱을 배포하기 "전에" 실행해 주세요. (실행 전이면 함께하기 화면의 손님 링크 칸이 안내만 보여요)
--         실수로 두 번 실행해도 괜찮아요.
--
-- 손님 = 함께 여행하지 않고 일정만 공유받는 사람. 가입·로그인 없이 링크로 열어요.
-- 바뀌는 것
--   1) trip_guest_links 표: 여행마다 손님 링크 코드 1개. 멤버만 만들기·보기·지우기(끄기)
--   2) guest_trip(코드) 함수: 코드가 맞으면 그 여행의 이름·도시·날짜와 일정(장소·메모)만 돌려줘요.
--      준비물·가계부·계좌·멤버 명단은 돌려주지 않아요. 로그인 안 한 사람(anon)도 부를 수 있어요.
--   손님이 고친 내용은 손님 폰에만 저장돼요. 이 DB에는 아무것도 쓰지 않아요.
-- =====================================================================

create table if not exists public.trip_guest_links (
  code       text primary key default replace(gen_random_uuid()::text, '-', ''),
  trip_id    uuid not null unique references public.trips (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.trip_guest_links enable row level security;
revoke all on public.trip_guest_links from anon;
grant select, insert, delete on public.trip_guest_links to authenticated;

drop policy if exists "trip_guest_links: 멤버 보기" on public.trip_guest_links;
drop policy if exists "trip_guest_links: 멤버 만들기" on public.trip_guest_links;
drop policy if exists "trip_guest_links: 멤버 지우기" on public.trip_guest_links;
create policy "trip_guest_links: 멤버 보기" on public.trip_guest_links
  for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "trip_guest_links: 멤버 만들기" on public.trip_guest_links
  for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = (select auth.uid()));
create policy "trip_guest_links: 멤버 지우기" on public.trip_guest_links
  for delete to authenticated
  using (public.is_trip_member(trip_id));

-- 손님 링크로 일정 받기. 코드가 없거나 꺼졌으면 null
create or replace function public.guest_trip(p_code text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'trip', jsonb_build_object(
      'id', t.id, 'title', t.title, 'city', t.city, 'city_id', t.city_id, 'country', t.country,
      'is_domestic', t.is_domestic, 'city_center', t.city_center,
      'start_date', t.start_date, 'end_date', t.end_date,
      'created_at', t.created_at, 'updated_at', t.updated_at
    ),
    'places', coalesce((
      select jsonb_agg(to_jsonb(p) - 'created_at' - 'updated_at')
      from public.places p
      where p.trip_id = t.id
    ), '[]'::jsonb)
  )
  from public.trip_guest_links l
  join public.trips t on t.id = l.trip_id
  where l.code = p_code;
$$;

revoke execute on function public.guest_trip(text) from public;
grant  execute on function public.guest_trip(text) to anon, authenticated;

-- API(PostgREST)가 새 표·함수를 바로 알도록
notify pgrst, 'reload schema';
