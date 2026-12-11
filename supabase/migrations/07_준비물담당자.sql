-- =====================================================================
-- 햄하몽 준비물 담당자: 준비물마다 챙길 사람 한 명  (데이터 구조 1.2)
--
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--         새 앱을 배포하기 "전에" 한 번 실행해요. (지금 쓰는 앱도 그대로 돌아가요)
--         실수로 두 번 실행해도 괜찮아요.
--
-- 바뀌는 것
--   1) 준비물에 assignee(담당자 계정 id) 칸 추가. 비어 있으면 "안 정함"
--   2) 멤버가 여행에서 나가면 그 사람이 맡은 준비물은 "안 정함"으로
-- =====================================================================


-- 1. 준비물: 담당자 칸 -----------------------------------------------------

alter table public.checklist_items
  add column if not exists assignee uuid references auth.users (id) on delete set null;


-- 2. 여행에서 나가면 맡은 준비물 풀기 ---------------------------------------

create or replace function public.clear_assignee_on_leave()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.checklist_items
  set assignee = null
  where trip_id = old.trip_id and assignee = old.user_id
    and exists (select 1 from public.trips t where t.id = old.trip_id);  -- 여행째 지울 때는 건너뜀
  return old;
end;
$$;

drop trigger if exists on_member_left_clear_assignee on public.trip_members;
create trigger on_member_left_clear_assignee
  after delete on public.trip_members
  for each row execute function public.clear_assignee_on_leave();
