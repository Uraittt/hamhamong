#!/usr/bin/env bash
# 햄하몽: 여러 기기(메인 PC·보조 PC·핸드폰의 Claude)에서 한 작업이 빠짐없이 main에 들어왔는지 확인
#
# 사용법:  bash scripts/check-sync.sh
#
# 하는 일
#   1) GitHub에서 최신 main과 모든 PR(pull request)을 받아와요
#   2) 이 PC의 main이 GitHub보다 뒤처졌는지/앞섰는지 알려줘요
#   3) PR마다 main에 들어갔는지 확인해요 (GitHub 웹의 squash 머지도 알아봐요)
#      → "안 합쳐짐"이 있으면 그 PR을 HM 님께 알리고, 필요한 SQL·확인 거리를 챙겨요
#   4) supabase/migrations 의 SQL 파일 목록을 보여줘요 (진행상황.md의 '실행 완료' 기록과 맞춰 보기)
#
# gh(깃허브 프로그램)나 토큰 없이 git만 써요.

set -u
cd "$(git rev-parse --show-toplevel)" || exit 1
git() { command git -c core.quotepath=false "$@"; } # 한글 파일 이름을 그대로 보여주기

echo "== GitHub에서 받아오는 중..."
git fetch -q origin || { echo "!! GitHub에 연결하지 못했어요"; exit 1; }
git fetch -q origin '+refs/pull/*/head:refs/remotes/origin/pr/*' 2>/dev/null

echo
echo "== 이 PC의 main 상태"
echo "   GitHub보다 뒤처진 커밋: $(git rev-list --count main..origin/main)  (0이 아니면 git pull)"
echo "   아직 안 올린 커밋:     $(git rev-list --count origin/main..main)  (0이 아니면 git push)"
[ -n "$(git status --porcelain)" ] && echo "   ※ 커밋 안 한 변경이 있어요 (git status)"

# 변경 지문(patch-id). 화면설계서(pptx)처럼 큰 파일은 빼고 비교해서 빠르게
EXCLUDE=(-- . ':(exclude)*.pptx')
declare -A PID_CACHE
commit_pid() {
  local c=$1
  if [ -z "${PID_CACHE[$c]:-}" ]; then
    PID_CACHE[$c]=$(git show "$c" --format= "${EXCLUDE[@]}" | git patch-id --stable | awk '{print $1}')
    [ -z "${PID_CACHE[$c]}" ] && PID_CACHE[$c]=none
  fi
  echo "${PID_CACHE[$c]}"
}

in_main() { # PR 끝 커밋 → 0이면 main에 들어감
  local sha=$1 base pid c s
  git merge-base --is-ancestor "$sha" origin/main && return 0
  base=$(git merge-base "$sha" origin/main)
  local -A later_pid=() later_subj=()
  # PR이 갈라진 뒤 main에 들어온 커밋만 (제목은 한 번에 받아요)
  while IFS=$'\t' read -r c s; do
    later_subj["$s"]=1
  done < <(git log --format=$'%H\t%s' "$base..origin/main")
  # 제목이 다 맞으면 지문 계산 없이 끝
  local all_subj=1
  while IFS= read -r s; do [ -n "${later_subj[$s]:-}" ] || { all_subj=0; break; }; done < <(git log --format=%s "$base..$sha")
  [ "$all_subj" -eq 1 ] && return 0
  for c in $(git rev-list "$base..origin/main"); do
    later_pid[$(commit_pid "$c")]=1
  done
  # squash 머지: PR 전체 변경 = main 커밋 하나
  pid=$(git diff "$base" "$sha" "${EXCLUDE[@]}" | git patch-id --stable | awk '{print $1}')
  [ -n "$pid" ] && [ -n "${later_pid[$pid]:-}" ] && return 0
  # rebase 머지: PR 커밋이 하나씩 main에
  for c in $(git rev-list "$base..$sha"); do
    s=$(git log -1 --format=%s "$c")
    [ -n "${later_subj[$s]:-}" ] && continue
    [ -n "${later_pid[$(commit_pid "$c")]:-}" ] && continue
    return 1
  done
  return 0
}

echo
echo "== PR 확인"
missing=0
for ref in $(git for-each-ref --format='%(refname:short)' 'refs/remotes/origin/pr/*' | sort -t/ -k3 -n); do
  n=${ref##*/}
  sha=$(git rev-parse "$ref")
  if ! in_main "$sha"; then
    missing=$((missing + 1))
    echo "   !! PR $n 안 합쳐짐: $(git log -1 --format='%s' "$sha")"
    base=$(git merge-base "$sha" origin/main)
    git diff --name-only "$base" "$sha" -- supabase/migrations | sed 's/^/        SQL 있음 → /'
  fi
done
[ "$missing" -eq 0 ] && echo "   모든 PR이 main에 들어가 있어요"

echo
echo "== supabase/migrations SQL 파일 (진행상황.md에 '실행 완료'로 적혀 있는지 확인)"
git ls-tree --name-only origin/main supabase/migrations/ | sed 's/^/   /'
