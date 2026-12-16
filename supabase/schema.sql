-- =====================================================================
-- 햄하몽 Supabase 표(테이블)와 보안 규칙  (데이터 구조 1.4)
--
-- 이미 0.7로 만든 프로젝트는 이 파일 대신 supabase/migrations/ 의 파일을 번호 순서대로 실행해요.
--
-- 사용법: Supabase 대시보드 → SQL Editor → New query → 이 파일 전체를 붙여넣고 Run.
--         새 프로젝트에서 "한 번만" 실행해요. (두 번 실행하면 "이미 있음" 오류가 나요)
--
-- 핵심 규칙 한 줄: "그 여행의 멤버(trip_members)인 사람만 그 여행을 읽고 쓸 수 있다."
-- 앱 코드의 이름(camelCase)과 DB 이름(snake_case)은 docs/데이터구조.md 에 짝지어 두었어요.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. 표 만들기
-- ---------------------------------------------------------------------

-- 사용자 정보 (로그인 정보 자체는 Supabase가 auth.users 에 따로 보관)
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  display_name       text not null default '',          -- 화면에 보일 이름 (예: 하영)
  checklist_template jsonb,                              -- 고친 기본 준비물. 없으면 앱 기본값
  created_at         timestamptz not null default now()
);

-- 여행
create table public.trips (
  id             uuid primary key default gen_random_uuid(),
  title          text not null,
  city           text not null,
  city_id        text,
  country        text,
  is_domestic    boolean,
  city_center    jsonb,                                  -- {"lat": .., "lng": ..}
  start_date     date not null,
  end_date       date not null,
  exchange_rates jsonb not null default '{}'::jsonb,     -- {"JPY": {"krw": 9.03, "date": "..", "source": "auto"}}
  created_by     uuid default auth.uid() references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint trips_dates_ok check (end_date >= start_date)
);

-- 어느 여행을 누가 함께 보는지
create table public.trip_members (
  trip_id   uuid not null references public.trips (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

-- 초대 링크 (/join/코드). 7일 뒤 만료
create table public.trip_invites (
  code       text primary key default replace(gen_random_uuid()::text, '-', ''),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now()
);

-- 손님 링크 (/guest/코드): 함께 가지 않는 사람에게 일정만 공유. 여행마다 1개 (12_손님공유.sql)
create table public.trip_guest_links (
  code       text primary key default replace(gen_random_uuid()::text, '-', ''),
  trip_id    uuid not null unique references public.trips (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 일정의 장소
create table public.places (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips (id) on delete cascade,
  day          integer not null check (day >= 1),
  sort_order   integer not null default 0,               -- 앱의 order (order는 SQL 예약어라 이름을 바꿈)
  name         text not null,
  category     text not null constraint places_category_check check (category in ('관광', '맛집', '카페', '숙소', '쇼핑', '기타')),  -- 쇼핑·기타는 10_장소카테고리.sql
  time         text,                                     -- "HH:mm"
  memo         text,
  map_url      text,
  lat          double precision,
  lng          double precision,
  hours        jsonb,                                    -- [일..토] 요일별 [{open, close}]
  hours_source text check (hours_source in ('google', 'manual')),
  kind         text not null default 'place' constraint places_kind_check check (kind in ('place', 'memo')),  -- 'memo' = 메모 카드 (11_메모카드.sql)
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- 준비물
create table public.checklist_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  text       text not null,
  checked    boolean not null default false,
  assignee   uuid references auth.users (id) on delete set null,  -- 담당자 (비면 안 정함)
  assign_all boolean not null default false,  -- 담당 = 모두 (각자 체크는 checklist_checks). 08_준비물모두.sql
  assignees  uuid[] not null default '{}',    -- 담당 = 고른 사람들 (각자 체크는 checklist_checks). 09_준비물여러명.sql
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- '모두' 준비물의 사람별 체크 (한 사람에 한 줄). 08_준비물모두.sql
create table public.checklist_checks (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references public.checklist_items (id) on delete cascade,
  trip_id    uuid not null references public.trips (id) on delete cascade,  -- 실시간 구독·보안 규칙용
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (item_id, user_id)
);

-- 지출
create table public.expenses (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references public.trips (id) on delete cascade,
  title      text not null,
  amount     numeric not null,
  currency   text not null,
  category   text not null check (category in ('식비', '교통', '숙소', '쇼핑', '관광', '기타')),
  paid_by    text not null,   -- 낸 사람: 사용자 id. 아직 함께하기 전인 사람은 이름(예: '하영')
  split_among text[] not null default '{}', -- 몫을 나눌 사람들(사용자 id 목록). 이 사람들끼리 1/N
  split_with text,            -- (예전 방식, 0.8까지) 'both' 또는 한 사람. 새 앱은 split_among을 씀
  day        integer not null check (day >= 0),           -- 0 = 여행 전
  sort_order integer not null default 0,
  memo       text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 정산 계좌: 내 기본 계좌 (한 사람에 하나). 06_정산계좌.sql
create table public.bank_accounts (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  bank       text not null check (char_length(bank) between 1 and 30),
  number     text not null check (number ~ '^[0-9-]{6,30}$'),   -- 숫자와 - 만
  holder     text not null check (char_length(holder) between 1 and 30),
  updated_at timestamptz not null default now()
);

-- 정산 계좌: 이 여행에서만 받을 계좌 (직접 입력)
create table public.trip_bank_accounts (
  trip_id    uuid not null references public.trips (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  bank       text not null check (char_length(bank) between 1 and 30),
  number     text not null check (number ~ '^[0-9-]{6,30}$'),
  holder     text not null check (char_length(holder) between 1 and 30),
  updated_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);

-- 자주 찾는 칸에 색인 (목록을 빨리 불러오려고)
create index trip_members_user_idx    on public.trip_members (user_id);
create index trip_invites_trip_idx    on public.trip_invites (trip_id);
create index places_trip_idx          on public.places (trip_id, day, sort_order);
create index checklist_items_trip_idx on public.checklist_items (trip_id, sort_order);
create index expenses_trip_idx        on public.expenses (trip_id, day, sort_order);
create index checklist_checks_trip_idx on public.checklist_checks (trip_id);


-- ---------------------------------------------------------------------
-- 2. 자동으로 해 주는 일 (함수 + 트리거)
-- ---------------------------------------------------------------------

-- 내가 그 여행의 멤버인지 (보안 규칙에서 씀)
create function public.is_trip_member(p_trip_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.trip_members
    where trip_id = p_trip_id and user_id = (select auth.uid())
  );
$$;

-- 그 사람과 내가 같은 여행에 있는지 (상대 이름을 보려고)
create function public.shares_trip_with(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.trip_members me
    join public.trip_members other on other.trip_id = me.trip_id
    where me.user_id = (select auth.uid()) and other.user_id = p_user_id
  );
$$;

-- 처음 로그인하면 profiles 에 빈 줄 하나 만들기
create function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 여행을 만들면 만든 사람을 첫 멤버(owner)로
create function public.add_trip_owner()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.trip_members (trip_id, user_id, role)
    values (new.id, new.created_by, 'owner');
  end if;
  return new;
end;
$$;

create trigger on_trip_created
  after insert on public.trips
  for each row execute function public.add_trip_owner();

-- 고칠 때마다 updated_at 을 지금 시각으로
create function public.touch_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trips_touch           before update on public.trips           for each row execute function public.touch_updated_at();
create trigger places_touch          before update on public.places          for each row execute function public.touch_updated_at();
create trigger checklist_items_touch before update on public.checklist_items for each row execute function public.touch_updated_at();
create trigger expenses_touch        before update on public.expenses        for each row execute function public.touch_updated_at();

-- 멤버가 여행에서 나가면 그 사람이 맡은 준비물은 "안 정함"으로
create function public.clear_assignee_on_leave()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.checklist_items
  set assignee = null
  where trip_id = old.trip_id and assignee = old.user_id
    and exists (select 1 from public.trips t where t.id = old.trip_id);  -- 여행째 지울 때는 건너뜀
  update public.checklist_items
  set assignees = array_remove(assignees, old.user_id)
  where trip_id = old.trip_id and old.user_id = any (assignees)
    and exists (select 1 from public.trips t where t.id = old.trip_id);
  return old;
end;
$$;

create trigger on_member_left_clear_assignee
  after delete on public.trip_members
  for each row execute function public.clear_assignee_on_leave();

-- 멤버가 여행에서 나가면 그 사람의 '모두' 준비물 체크도 지우기
create function public.clear_checks_on_leave()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.checklist_checks
  where trip_id = old.trip_id and user_id = old.user_id;
  return old;
end;
$$;

create trigger on_member_left_clear_checks
  after delete on public.trip_members
  for each row execute function public.clear_checks_on_leave();

-- 초대 링크 미리 보기: 들어가기 전에 "○○ 여행에 함께하기" 화면에 보여줄 정보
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

-- 초대 코드로 들어가기. 성공하면 여행 id 를 돌려줌
create function public.join_trip(p_code text)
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

-- 함수는 로그인한 사람만 부를 수 있게 (트리거용 함수는 아무도 직접 못 부르게)
revoke execute on function public.is_trip_member(uuid)   from public, anon;
revoke execute on function public.shares_trip_with(uuid) from public, anon;
revoke execute on function public.invite_info(text)      from public, anon;
revoke execute on function public.join_trip(text)        from public, anon;
revoke execute on function public.handle_new_user()      from public, anon, authenticated;
revoke execute on function public.add_trip_owner()       from public, anon, authenticated;
revoke execute on function public.clear_checks_on_leave() from public, anon, authenticated;
grant  execute on function public.is_trip_member(uuid)   to authenticated;
grant  execute on function public.shares_trip_with(uuid) to authenticated;
grant  execute on function public.invite_info(text)      to authenticated;
grant  execute on function public.join_trip(text)        to authenticated;
revoke execute on function public.guest_trip(text)       from public;
grant  execute on function public.guest_trip(text)       to anon, authenticated;  -- 손님은 로그인 없이 불러요


-- ---------------------------------------------------------------------
-- 3. 보안 규칙 (RLS: 줄마다 누가 읽고 쓸 수 있는지)
-- ---------------------------------------------------------------------

alter table public.profiles        enable row level security;
alter table public.trips           enable row level security;
alter table public.trip_members    enable row level security;
alter table public.trip_invites    enable row level security;
alter table public.places          enable row level security;
alter table public.checklist_items enable row level security;
alter table public.expenses        enable row level security;
alter table public.bank_accounts      enable row level security;
alter table public.trip_bank_accounts enable row level security;
alter table public.checklist_checks   enable row level security;
alter table public.trip_guest_links   enable row level security;

-- 로그인 안 한 사람(anon)은 아무 표도 못 봄. 로그인한 사람(authenticated)만 아래 규칙대로
revoke all on public.profiles, public.trips, public.trip_members, public.trip_invites,
              public.places, public.checklist_items, public.expenses from anon;
grant select, insert, update, delete on public.trips, public.places, public.checklist_items, public.expenses to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, delete on public.trip_members to authenticated;
grant select, insert, delete on public.trip_invites to authenticated;
revoke all on public.bank_accounts, public.trip_bank_accounts from anon;
grant select, insert, update, delete on public.bank_accounts, public.trip_bank_accounts to authenticated;
revoke all on public.checklist_checks from anon;
grant select, insert, delete on public.checklist_checks to authenticated;
revoke all on public.trip_guest_links from anon;
grant select, insert, delete on public.trip_guest_links to authenticated;

-- profiles: 내 것 + 같은 여행에 있는 사람 것은 보기, 고치기는 내 것만
create policy "profiles: 나와 함께하는 사람 보기" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or public.shares_trip_with(id));
create policy "profiles: 내 것 만들기" on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));
create policy "profiles: 내 것 고치기" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- trips: 멤버는 보기·고치기, 만들기는 누구나(만든 사람=나), 지우기는 만든 사람만
create policy "trips: 멤버 보기" on public.trips
  for select to authenticated
  using (created_by = (select auth.uid()) or public.is_trip_member(id));
create policy "trips: 만들기" on public.trips
  for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "trips: 멤버 고치기" on public.trips
  for update to authenticated
  using (public.is_trip_member(id))
  with check (public.is_trip_member(id));
create policy "trips: 만든 사람 지우기" on public.trips
  for delete to authenticated
  using (created_by = (select auth.uid()));

-- trip_members: 같은 여행 멤버 명단 보기, 나가기는 나만. 들어오기는 트리거·join_trip 으로만
create policy "trip_members: 멤버 보기" on public.trip_members
  for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "trip_members: 스스로 나가기" on public.trip_members
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- trip_invites: 멤버만 초대 링크 만들기·보기·지우기
create policy "trip_invites: 멤버 보기" on public.trip_invites
  for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "trip_invites: 멤버 만들기" on public.trip_invites
  for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = (select auth.uid()));
create policy "trip_invites: 멤버 지우기" on public.trip_invites
  for delete to authenticated
  using (public.is_trip_member(trip_id));

-- trip_guest_links: 멤버만 손님 링크 만들기·보기·지우기(끄기). 손님은 guest_trip 함수로만 읽어요
create policy "trip_guest_links: 멤버 보기" on public.trip_guest_links
  for select to authenticated
  using (public.is_trip_member(trip_id));
create policy "trip_guest_links: 멤버 만들기" on public.trip_guest_links
  for insert to authenticated
  with check (public.is_trip_member(trip_id) and created_by = (select auth.uid()));
create policy "trip_guest_links: 멤버 지우기" on public.trip_guest_links
  for delete to authenticated
  using (public.is_trip_member(trip_id));

-- places / checklist_items / expenses: 그 여행 멤버면 전부 가능
create policy "places: 멤버 전부" on public.places
  for all to authenticated
  using (public.is_trip_member(trip_id))
  with check (public.is_trip_member(trip_id));
create policy "checklist_items: 멤버 전부" on public.checklist_items
  for all to authenticated
  using (public.is_trip_member(trip_id))
  with check (public.is_trip_member(trip_id));
create policy "expenses: 멤버 전부" on public.expenses
  for all to authenticated
  using (public.is_trip_member(trip_id))
  with check (public.is_trip_member(trip_id));


-- checklist_checks: 그 여행 멤버는 보기, 체크·해제는 본인 것만
create policy "checklist_checks: 멤버 보기" on public.checklist_checks
  for select to authenticated
  using (public.is_trip_member(trip_id));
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


-- bank_accounts: 본인 + 나와 같은 여행에 있는 사람은 보기, 고치기는 본인만
-- trip_bank_accounts: 그 여행 멤버만 보기, 고치기는 본인만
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

-- ---------------------------------------------------------------------
-- 4. 실시간 반영 켜기 (한쪽 폰에서 고치면 다른 폰에 바로)
-- ---------------------------------------------------------------------

alter publication supabase_realtime
  add table public.trips, public.trip_members, public.places, public.checklist_items, public.expenses,
            public.checklist_checks;
