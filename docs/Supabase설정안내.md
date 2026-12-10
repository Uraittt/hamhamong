# Supabase 설정 안내

> 2026-12-09 작성 · 햄하몽 2단계(로그인·부부 공동 편집)를 위한 한 번만 하는 준비예요.
> 새 PC에서는 **5번(키 넣기)만** 다시 하면 돼요.

## 1. 프로젝트 만들기

1. [supabase.com](https://supabase.com)에서 가입·로그인 (GitHub 계정으로 가입 가능)
2. **New project** → 이름 `hamhamong`
3. **Database Password**: 자동 생성된 비밀번호를 그대로 쓰고, 안전한 곳(비밀번호 관리 앱 등)에 저장. 앱 코드에는 넣지 않아요.
4. **Region**: Northeast Asia (Seoul) — 한국에서 가장 빨라요
5. 플랜은 **Free**. 만들어지는 데 1~2분 걸려요.

## 2. 표와 보안 규칙 만들기

1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. 저장소의 [`supabase/schema.sql`](../supabase/schema.sql) 내용을 **전부** 복사해 붙여넣기
3. **Run** → 아래쪽에 `Success. No rows returned`가 나오면 성공
4. 확인: 왼쪽 **Table Editor**에 표 7개(`profiles`, `trips`, `trip_members`, `trip_invites`, `places`, `checklist_items`, `expenses`)가 보이면 끝

⚠️ 이 SQL은 **새 프로젝트에서 한 번만** 실행해요. 두 번 실행하면 "already exists" 오류가 나요(데이터는 망가지지 않아요).

## 2-1. 이미 만든 프로젝트에 바뀐 내용 넣기 (migrations)

`schema.sql`을 실행한 뒤에 DB가 바뀌면 [`supabase/migrations/`](../supabase/migrations/)에 번호를 붙인 파일이 생겨요. **이미 쓰고 있는 프로젝트**는 아직 안 넣은 파일을 번호 순서대로 한 번씩 실행해요. (새 프로젝트는 `schema.sql`에 이미 들어 있어서 필요 없어요.)

| 파일 | 언제 | 내용 |
|---|---|---|
| `05_함께하기.sql` | 5번(함께하기) PR을 합치기 **전에** | 지출 `split_among` 칸 추가, 초대 받기 화면 정보, 처음 들어온 사람에게 '하영' 지출 넘기기 |

1. Supabase 대시보드 → 내 프로젝트 → 왼쪽 메뉴 **SQL Editor** → **New query**
2. 파일 내용을 **전부** 복사해 붙여넣기 → **Run**
3. 아래쪽에 `Success. No rows returned`가 나오면 성공 (`already exists, skipping` 같은 알림은 괜찮아요)
4. 확인: **Table Editor** → `expenses` 표의 칸 목록에 `split_among`이 보이면 끝

이 파일들은 두 번 실행해도 괜찮게 만들었고, 실행한 뒤에도 지금 배포된 앱이 그대로 돌아가요.

## 3. 로그인 메일에 6자리 코드 넣기

햄하몽은 메일 속 링크 대신 **코드**를 앱에 입력해서 로그인해요. Supabase 기본 메일에는 링크만 있어서 바꿔 줘야 해요.

> ⚠️ **제목·본문이 수정되지 않을 때**: 2026년 6월 3일 이후 만든 **무료 프로젝트**는 Supabase 기본 메일 발송을 쓰는 동안 템플릿을 고칠 수 없어요([공지](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)).
> 1. 먼저 **Magic link or OTP** 템플릿 본문에 `{{ .Token }}`이 이미 들어 있는지 보세요. 들어 있으면 고치지 않아도 코드 로그인이 돼요. 이 경우 1~4번은 건너뛰고 5번만 확인하세요.
> 2. 없으면 3-1 "내 메일 계정으로 보내기(SMTP)"를 먼저 하세요. 연결하면 템플릿을 고칠 수 있고, 메일 한도도 시간당 2통에서 30통으로 늘어나요.

1. **Authentication** → **Emails**(Email Templates) → **Magic link or OTP** 템플릿
2. 제목(Subject): `햄하몽 로그인 코드`
3. 본문(Body)을 아래로 바꾸고 저장

```html
<h2>햄하몽 로그인 코드</h2>
<p>앱에 아래 코드를 입력하세요.</p>
<p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
<p>코드는 1시간 동안 쓸 수 있어요. 직접 요청하지 않았다면 이 메일은 무시하세요.</p>
```

4. 같은 내용을 **Confirm sign up** 템플릿에도 넣어 주세요. (메일 확인 기능이 켜져 있으면 처음 가입하는 사람에게는 이 템플릿이 가요)
5. **Authentication** → **Sign In / Providers** → **Email**에서 **Email OTP Length**가 `6`인지 확인. (프로젝트에 따라 8로 되어 있는 경우가 있어요)

### 3-1. 내 메일 계정으로 보내기 (SMTP, 템플릿이 안 고쳐질 때만)

Gmail 계정으로 보내는 방법이에요. 무료이고 도메인이 없어도 돼요.

1. Google 계정([myaccount.google.com](https://myaccount.google.com))에서 **2단계 인증** 켜기
2. 같은 곳에서 **앱 비밀번호** 만들기 (이름: `supabase`) → 16자리 비밀번호 복사. Gmail 비밀번호 대신 이걸 써요.
3. Supabase → **Authentication** → **Emails** → **SMTP Settings** → **Enable Custom SMTP** 켜기
   - Sender email: 내 Gmail 주소 · Sender name: `햄하몽`
   - Host: `smtp.gmail.com` · Port: `465` (안 되면 `587`)
   - Username: 내 Gmail 주소 · Password: 2번의 앱 비밀번호
4. 저장한 뒤 위 3번(템플릿 고치기)을 다시 하기

- 앱 비밀번호는 git이나 앱 코드에 넣지 마세요. Supabase 설정 화면에만 넣어요.
- 참고: [Supabase SMTP 안내](https://supabase.com/docs/guides/auth/auth-smtp)

## 4. 접속 주소(URL) 설정

1. **Authentication** → **URL Configuration**
2. **Site URL**: Vercel 배포 주소 (예: `https://hamhamong.vercel.app` — 실제 주소로)
3. **Redirect URLs**에 `http://localhost:3000` 추가 (개발할 때용)

코드 로그인은 링크를 쓰지 않아서 꼭 필요하진 않지만, 나중에 메일 속 링크가 잘못된 주소로 가는 일을 막아요.

## 5. 키를 앱에 넣기

1. 프로젝트 화면 위쪽 **Connect** 버튼 (또는 **Settings → API Keys**)
2. 두 값을 복사
   - Project URL: `https://xxxx.supabase.co`
   - Publishable key: `sb_publishable_...` 로 시작
3. 프로젝트 폴더의 `.env.local`에 추가 (기존 지도 키 아래에)

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

4. Vercel → 프로젝트 → **Settings → Environment Variables**에도 같은 두 개를 넣고 다시 배포

- Publishable key는 브라우저에 공개돼도 괜찮은 키예요. 보안 규칙(RLS)이 허락한 것만 할 수 있어요.
- `sb_secret_...`로 시작하는 **Secret key는 절대 앱이나 git에 넣지 마세요.**
- `.env.local`은 `.gitignore`에 들어 있어서 git에 올라가지 않아요.

## 알아 둘 것 (무료 플랜)

- **7일 동안 아무도 안 쓰면 프로젝트가 일시정지**돼요. 대시보드에서 프로젝트를 열고 **Restore**를 누르면 다시 켜져요.
- 기본 메일 발송은 **프로젝트 전체에서 시간당 2통**이에요. 같은 사람은 60초에 한 번만 코드를 요청할 수 있어요. 테스트하다 막히면 잠시 기다리거나, 무료 메일 서비스(SMTP)를 연결하면 늘릴 수 있어요.
- 한도: 프로젝트 2개, DB 500MB, 월 활성 사용자 5만 명.

## 출처 (2026-12-09 확인)

- [요금제](https://supabase.com/pricing) · [Auth 사용 한도](https://supabase.com/docs/guides/auth/rate-limits)
- [이메일 코드 로그인](https://supabase.com/docs/guides/auth/auth-email-passwordless) · [메일 템플릿](https://supabase.com/docs/guides/auth/auth-email-templates)
- [API 키](https://supabase.com/docs/guides/api/api-keys)
