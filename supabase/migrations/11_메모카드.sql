-- =====================================================================
-- 햄하몽 일정 메모 카드  (데이터 구조 1.8)
--
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--         새 앱을 배포하기 "전에" 실행하면 [+ 메모] 버튼이 바로 보여요.
--         (실행 전에 배포돼도 [+ 메모] 버튼만 숨겨지고 나머지는 그대로 돌아가요)
--         실수로 두 번 실행해도 괜찮아요.
--
-- 바뀌는 것
--   장소(places)에 kind 칸 추가: 'place'(보통 장소, 기본값) / 'memo'(메모 카드)
--   메모 카드는 같은 표에 장소처럼 저장해요: 글은 name, 카테고리는 '기타', 위치·시간 없음
--   → Day 안 순서(sort_order), 실시간 반영, 보안 규칙(여행 멤버만)이 장소와 똑같이 적용돼요
-- =====================================================================

alter table public.places
  add column if not exists kind text not null default 'place';

-- 'place' / 'memo' 말고 다른 값은 거절 (두 번 실행해도 되게 지우고 다시 만들어요)
alter table public.places drop constraint if exists places_kind_check;
alter table public.places
  add constraint places_kind_check check (kind in ('place', 'memo'));

-- API(PostgREST)가 새 칸을 바로 알도록
notify pgrst, 'reload schema';
