-- =====================================================================
-- 햄하몽 5번 함께하기: 여러 명 정산 + 초대 받기 화면 보강  (데이터 구조 0.9)
--
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--         새 앱을 배포(PR 합치기)하기 "전에" 한 번 실행해요.
--         지금 쓰는 앱도 이 변경 뒤에 그대로 돌아가게 만들었어요.
--         실수로 두 번 실행해도 괜찮아요.
--
-- 바뀌는 것
--   1) 지출에 split_among(몫을 나눌 사람 명단) 칸 추가, 기존 split_with 값을 옮겨 담기
--   2) join_trip: 처음 들어오는 사람이 생기면 연습용 이름 '하영'을 그 사람 계정으로 바꾸기
--   3) invite_info: 초대한 사람 이름, 지금 멤버 수도 돌려주기
-- =====================================================================


-- 1. 지출: 몫을 나눌 사람 명단 -------------------------------------------

alter table public.expenses
  add column if not exists split_among text[] not null default '{}';

-- split_with는 예전 앱과 함께 쓰려고 남겨 두되, 비어 있어도 되게
alter table public.expenses
  alter column split_with drop not null;

-- 기존 지출 옮겨 담기 (아직 split_among이 비어 있는 것만)
--   'both'(둘이 반반) → 그 여행 멤버 전원 (+ 아직 혼자인 여행이면 '하영')
--   그 밖(한 사람)    → 그 한 사람
update public.expenses e
set split_among = case
  when e.split_with = 'both' then
    array(select m.user_id::text from public.trip_members m where m.trip_id = e.trip_id order by m.joined_at)
    || case when (select count(*) from public.trip_members m where m.trip_id = e.trip_id) <= 1
            then array['하영'] else array[]::text[] end
  else array[e.split_with]
end
where cardinality(e.split_among) = 0 and e.split_with is not null;


-- 2. 초대 코드로 들어오기 ------------------------------------------------

create or replace function public.join_trip(p_code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_trip_id uuid;
  v_me      uuid := (select auth.uid());
  v_before  integer;
  v_added   integer;
begin
  if v_me is null then
    raise exception '로그인이 필요해요';
  end if;

  select trip_id into v_trip_id
  from public.trip_invites
  where code = p_code and expires_at >= now();

  if v_trip_id is null then
    raise exception '초대 링크가 없거나 만료됐어요';
  end if;

  select count(*) into v_before from public.trip_members where trip_id = v_trip_id;

  insert into public.trip_members (trip_id, user_id, role)
  values (v_trip_id, v_me, 'member')
  on conflict (trip_id, user_id) do nothing;
  get diagnostics v_added = row_count;

  -- 혼자 쓰던 여행에 처음 들어온 사람이면, 가계부에 이름으로 적어 둔 '하영'을 이 사람으로
  if v_added = 1 and v_before = 1 then
    update public.expenses
    set paid_by     = case when paid_by = '하영' then v_me::text else paid_by end,
        split_with  = case when split_with = '하영' then v_me::text else split_with end,
        split_among = array_replace(split_among, '하영', v_me::text)
    where trip_id = v_trip_id
      and (paid_by = '하영' or split_with = '하영' or '하영' = any (split_among));
  end if;

  return v_trip_id;
end;
$$;


-- 3. 초대 링크 미리 보기 (돌려주는 칸이 늘어서 지우고 다시 만들어요) ---------

drop function if exists public.invite_info(text);

create function public.invite_info(p_code text)
returns table (
  trip_id uuid, title text, city text, start_date date, end_date date,
  expired boolean, already_member boolean, inviter_name text, member_count integer
)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.title, t.city, t.start_date, t.end_date,
         i.expires_at < now(),
         exists (select 1 from public.trip_members m where m.trip_id = t.id and m.user_id = (select auth.uid())),
         coalesce(p.display_name, ''),
         (select count(*)::integer from public.trip_members m where m.trip_id = t.id)
  from public.trip_invites i
  join public.trips t on t.id = i.trip_id
  left join public.profiles p on p.id = i.created_by
  where i.code = p_code;
$$;

revoke execute on function public.invite_info(text) from public, anon;
revoke execute on function public.join_trip(text)   from public, anon;
grant  execute on function public.invite_info(text) to authenticated;
grant  execute on function public.join_trip(text)   to authenticated;
