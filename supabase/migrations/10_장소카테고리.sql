-- =====================================================================
-- 햄하몽 장소 카테고리에 쇼핑·기타 추가  (데이터 구조 1.6)
--
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--         새 앱을 배포하기 "전에" 한 번 실행해요. (지금 쓰는 앱도 그대로 돌아가요)
--         실수로 두 번 실행해도 괜찮아요.
--
-- 바뀌는 것
--   장소(places)의 카테고리 검사 규칙: 관광·맛집·카페·숙소 → + 쇼핑·기타
-- =====================================================================

-- 1. 예전 카테고리 검사 규칙 지우기 (이름이 무엇이든 category를 검사하는 규칙을 찾아서)
do $$
declare
  r record;
begin
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.places'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%category%'
  loop
    execute format('alter table public.places drop constraint %I', r.conname);
  end loop;
end;
$$;

-- 2. 새 규칙: 쇼핑·기타 추가
alter table public.places
  add constraint places_category_check
  check (category in ('관광', '맛집', '카페', '숙소', '쇼핑', '기타'));
