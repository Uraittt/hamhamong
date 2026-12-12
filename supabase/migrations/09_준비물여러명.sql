-- =====================================================================
-- 햄하몽 준비물 담당 "원하는 사람만": 고른 여러 명이 각자 챙기는 준비물  (데이터 구조 1.5)
--
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--         새 앱을 배포하기 "전에" 한 번 실행해요. (지금 쓰는 앱도 그대로 돌아가요)
--         실수로 두 번 실행해도 괜찮아요.
--
-- 바뀌는 것
--   1) 준비물에 assignees(고른 사람들 계정 id 목록) 칸 추가. 비어 있으면 쓰지 않음
--        담당 정하는 법:  assign_all(모두) → assignees(고른 사람들, 각자 체크) → assignee(한 명) → 안 정함
--        체크는 08에서 만든 checklist_checks 표를 같이 써요 (사람마다 한 줄)
--   2) 멤버가 여행에서 나가면 그 사람을 담당(한 명·고른 사람들)에서 빼요
-- =====================================================================


-- 1. 준비물: 고른 사람들 --------------------------------------------------

alter table public.checklist_items
  add column if not exists assignees uuid[] not null default '{}';


-- 2. 여행에서 나가면 담당에서 빼기 (07의 함수를 고쳐 써요) ------------------

create or replace function public.clear_assignee_on_leave()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  -- 여행째 지울 때는 건너뜀
  if not exists (select 1 from public.trips t where t.id = old.trip_id) then
    return old;
  end if;
  update public.checklist_items
  set assignee = null
  where trip_id = old.trip_id and assignee = old.user_id;
  update public.checklist_items
  set assignees = array_remove(assignees, old.user_id)
  where trip_id = old.trip_id and old.user_id = any (assignees);
  return old;
end;
$$;

revoke execute on function public.clear_assignee_on_leave() from public, anon, authenticated;

-- 트리거는 07에서 만든 on_member_left_clear_assignee 를 그대로 써요 (없으면 만들기)
drop trigger if exists on_member_left_clear_assignee on public.trip_members;
create trigger on_member_left_clear_assignee
  after delete on public.trip_members
  for each row execute function public.clear_assignee_on_leave();
