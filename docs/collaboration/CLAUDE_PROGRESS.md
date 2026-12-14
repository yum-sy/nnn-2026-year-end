# Claude Code 진행 기록

Claude Code(프런트엔드·비주얼 디자인)가 완료한 작업, 검증 범위, 남은 일, Codex와 팀장에게 전달할 내용을 기록한다.
브랜치는 `feature/frontend`이며, PR #2로 main에 병합되어 GitHub Pages에 배포되었다.

최종 갱신: 2026-12-14 (야간 작업)

## 현재 상태 요약

참가자 화면 전체(이름 확인 → 사진 → 대기 → 카드팩 개봉 → 카드 → 저장 → 팀 컬렉션)를 구현했고,
API 호출은 [공통 계약](../API_CONTRACT.md)과 `shared/schemas.ts`를 그대로 따른다.
실제 운영 API로 이름 확인 → 원본 사진 모드 생성 → 개봉 → 카드 표시 → PNG 생성까지 한 번 통과했다(아래). AI 모드 생성, 공개 전환, 재생성은 실제 API로 실행하지 않았고 개발 전용 Mock으로만 검증했다.

## 구현한 것

| 범위 | 내용 |
|---|---|
| 카드 렌더러 | Canvas 2D, 1200×1800(2:3). 화면 표시와 PNG 저장이 같은 코드. 포지션 프레임 10종(외곽선 형태가 포지션마다 다름), 컨디션 3종, 이펙트 8종, 앞면·뒷면 |
| 화면 | 카카오톡 인앱 안내, 랜딩, 사진 등록, 대기, 카드팩 개봉(건너뛰기·동작 줄이기 대응), 카드(홀로그램·뒤집기·집중 보기), 저장 시트, 팀 컬렉션 |
| API 연동 | `src/features/api/` — `http.ts`(실제), `mock.ts`(개발 전용), `adapt.ts`(응답 → 화면 모델), `client.ts` |
| 복구 | 세션 토큰·이름·진행 중 jobId를 기기에 보관. 새로고침·재접속 시 `activeJobId` 또는 보관한 jobId로 대기 화면 복귀. 세션 만료 시 이름으로 재확인 |
| 중복 방지 | 제출 동작 하나에 UUID 하나, 재전송 시 같은 UUID 유지. `GENERATION_IN_PROGRESS`면 새 요청 없이 진행 중 작업으로 복귀 |
| 재생성 | 명세의 경고 문구와 3개 버튼(현재 카드 저장/재생성/취소). 확인 후에만 `replacementConfirmed=true` |
| 원본 사진 대체 | AI 생성이 실패한 뒤에만 노출. 별도 동의 체크 후 `imageMode=ORIGINAL`로 사진을 다시 첨부해 요청 |
| 서명 URL 만료 | 화보는 카드 ID 기준으로 캐시. 로드 실패 시 카드·컬렉션을 다시 조회(카드당 2회, 컬렉션 30초당 1회 제한) |
| 대기 화면 | 서버 상태(QUEUED/PROCESSING/SUCCEEDED/FAILED)만 표시. 진행률·남은 시간·대기 순번은 표시하지 않음(서버가 제공하지 않음) |

## 실제로 실행한 검증

모두 이 Mac의 데스크톱 Chromium(앱 내장 브라우저), Mock 모드에서 실행했다.

**실제 운영 API (로컬 개발 서버 `http://localhost:5173` → Supabase):**

- `GET /collection` 200 → 화면에 `0 / 15 LEGENDS UNLOCKED`와 잠긴 카드 15장 표시
- `POST /player/verify`에 등록되지 않은 가상 이름 → 404 → 화면에 "2026 송년 기념 카드 생성 권한이 없습니다."
- CORS: `https://yum-sy.github.io`와 `http://localhost:5173` 출처가 허용됨을 응답 헤더로 확인
- 등록된 테스트 선수 이름으로 `POST /player/verify` 200 → 세션 발급, 사진 등록 화면 진입, `0 / 3 CREATED` 표시 (동기화 전에는 같은 이름이 404였다)
- 새로고침 후 `GET /player/card` 200 → 이름 재입력 없이 사진 등록 화면으로 복귀
- 원본 사진 모드(`imageMode=ORIGINAL`, 가상 이미지)로 `POST /generation/create` → 503 `SERVICE_PAUSED`(약 6초 후 응답). 화면에 "지금은 카드 생성이 잠시 중단되어 있습니다." 표시, 사진·동의 상태 유지, 생성 횟수 0회 유지
- 팀장이 생성 중지를 푼 뒤 같은 요청을 다시 실행: `POST /generation/create` 202 → `GET /generation/status` 200 두 번 → `GET /player/card` 200 → 카드팩 개봉 → 카드 화면(`1 / 3 CREATED`, 일련번호 `NNN26-01-01`)
- 화보 이미지: Storage 서명 URL 200, Canvas에 합성된 뒤에도 `toBlob`이 성공(오염 없음)해 1200×1800 PNG 약 2.8MB 생성. 즉 화보 CORS는 `localhost:5173` 출처에서 문제없음
- 앞면·뒷면이 실제 서버 데이터(능력치 18종, 스킬, 소개)로 그려지는 것을 화면으로 확인
- 새로고침 후 `GET /player/card` 200과 새 서명 URL로 카드 화면 복귀
- 실행하지 않은 것: AI 모드 생성, 공개 전환(`/player/visibility`), 재생성, 서명 URL 5분 만료 후 재조회, 세션 만료 재확인, 실제 파일 저장

**배포 주소 (`https://yum-sy.github.io/nnn-2026-year-end/`, PR #2 병합 커밋 134e877):**

- PR #2(`feature/frontend` → main)를 팀장 요청으로 병합. Pages 워크플로의 verify·deploy 단계 모두 성공
- 랜딩 화면 표시, 콘솔 오류 없음
- 팀 컬렉션: `GET /collection` 200 → `0 / 15 LEGENDS UNLOCKED`
- 테스트 선수 이름 확인 `POST /player/verify` 200 → 기존 카드의 화보 서명 URL 200 → Canvas 합성 후 1200×1800 PNG 약 2.8MB 생성. 배포 출처에서도 화보 CORS 문제없음
- 배포 주소에서는 새로 생성하지 않았다(생성 횟수 1회 그대로). 개봉 여부는 기기별로 기억하므로 처음 접속한 기기에서는 개봉 연출부터 나온다
- 확인 환경은 데스크톱 Chromium의 375×812 화면이며 실기기가 아니다

**Mock 모드:**

- `npm test`: 11개 통과(Codex 7개 + 프런트 4개 `tests/frontend.test.ts`). 병합 직후 첫 실행에서 1개가 한 번 실패했고, 이후 연속 3회는 모두 통과했다. 실패한 테스트 이름은 확인하지 못했다.
- `npx tsc --noEmit`, `npm run build` 통과. 운영 빌드 결과물에 Mock 코드·가상 선수 이름이 없음을 문자열 검색으로 확인.
- 375×812 화면에서 전체 흐름: 미등록 이름 안내 문구, 이름 확인, 사진 첨부(스크립트로 파일 주입), 동의, 생성 요청, 대기, 대기 중 새로고침 후 복귀, 개봉, 카드, 공개 여부 선택, 뒷면, 저장 시트, 재생성 경고.
- 생성 실패(`?fail=1`): 실패 화면, 기존 카드와 횟수 유지, 다시 시도 → 원본 사진 동의 → ORIGINAL 카드 생성(횟수 1→2, 일련번호 `-02`).
- 3회 소진 상태: 새 카드 생성 버튼 비활성과 안내 문구.
- 컬렉션: 14/15 표시, 내 카드 공개 전환 후 `COLLECTION COMPLETE` 화면.
- 디자인 검수(`/#gallery=all`, `=fx`, `=back`, `=long`): 프레임 10 × 컨디션 3 = 30조합, 이펙트 8종, 뒷면 10종, 긴 이름·별명·소개 카드를 화면으로 확인.
- PNG 생성 함수 결과: 앞면·뒷면 1200×1800, 양면 2580×1920. 실제 파일 저장·공유 시트는 실행하지 않았다.
- 812×375 가로, 768×1024 태블릿에서 카드가 잘리지 않음.

검수 중 고친 것: 뒷면에서 긴 별명이 OVR 표시와 겹침, COSMIC 이펙트의 과한 빛 번짐, AURA 후광의 딱딱한 원반 경계, 좁은 화면에서 `COLLECTION COMPLETE` 제목 잘림, 실패 화면 중복 문구.

## 검증하지 못한 것

- 실제 API의 AI 모드 생성, 공개 전환, 재생성, 서명 URL 만료 재조회, 세션 만료 재확인
- 실기기: iOS Safari, Android Chrome, Samsung Internet, 카카오톡 인앱 브라우저와 외부 브라우저 전환
- 카메라 촬영, HEIC 사진, 공유 시트·파일 저장, 길게 눌러 저장
- 15명 동시 접속 시 프런트 동작, 저사양 기기 성능
- 린트(저장소에 린터가 설정되어 있지 않음)

## 구현하지 않은 것 / 알려진 문제

- P2 항목(기기 기울기 센서 홀로그램, 효과음)은 구현하지 않았다. 홀로그램은 터치·마우스 위치에만 반응한다.
- 폰트 CSS가 크다(빌드 결과 CSS 약 360KB, gzip 약 120KB). 한글 폰트를 필요한 굵기만 남겼지만 추가로 줄일 여지가 있다.
- Mock의 선수 화보는 단순한 실루엣이라, 실제 AI 화보 위에서 이펙트·프레임이 얼굴을 가리는지는 실제 이미지로 다시 봐야 한다.
- 화보 서명 URL이 저장 직전에 만료되면 화보 없이 그려질 수 있다. 화면 표시 쪽은 재조회하지만 저장 직전 재조회는 넣지 않았다.

## Codex에게

1. **CORS 출처**: `https://yum-sy.github.io`와 `http://localhost:5173`은 이미 허용되어 있음을 확인했다. 다른 포트(5174 등)는 403이다.
2. **화보 이미지 CORS**: 카드 합성은 Canvas에 화보를 그린 뒤 PNG로 내보낸다. 서명 URL 응답에 `Access-Control-Allow-Origin`이 없으면 저장이 실패한다(`crossOrigin='anonymous'`는 설정해 두었다). 실제 URL로는 아직 확인하지 못했다.
3. **스킬 아이콘 ID 확정 목록**(선수 시트 드롭다운에 쓸 수 있음): `basketball`, `target`, `flame`, `bolt`, `shield`, `eye`, `crown`, `cheers`, `clock`, `heart`, `rocket`, `brain`, `lock`, `hand`, `star`, `mic`, `wall`. 대소문자는 무시한다. 별칭 `humor`→`cheers`, `fire`→`flame`, `lightning`→`bolt` 등을 받는다. 모르는 값은 농구 스킬이면 `basketball`, 유머 스킬이면 `cheers`로 그린다.
4. **긴 문구**: 별명·스킬명·효과 문구는 폭에 맞춰 줄이다가 한계에서 말줄임표로 자른다. 소개 글은 한글 약 250자짜리 예시가 글자 크기를 줄여 뒷면에 모두 들어가는 것을 확인했다. 그보다 많이 길면 끝이 말줄임표로 잘린다.
5. **내가 바꾼 공용 파일**: `package.json`(framer-motion, @fontsource 2종, @vitejs/plugin-react, sharp, `assets` 스크립트), `vite.config.ts`(React 플러그인, `__MOCK__` 빌드 상수), `index.html`(OG 메타, `#root`), `src/main.tsx`. `shared/`, `supabase/`, `.github/`, `google-sheets/`는 수정하지 않았다.
6. **Mock 조건**: 개발 서버에서 `VITE_SUPABASE_URL`이 없거나 `VITE_USE_MOCK=true`일 때만 켜진다. 운영 빌드(`vite build`)에서는 환경 변수와 무관하게 항상 꺼지고 번들에서 빠진다.
7. `feature/backend`(a73ab08)를 `feature/frontend`에 병합했다. `package.json` 스크립트는 양쪽 것을 모두 유지했다.
8. 계약에 없는 것은 쓰지 않았다. 대기 순번이 필요하면 `status` 응답에 필드를 추가해 주면 표시할 수 있다(지금은 표시하지 않음).

## 팀장 확인이 필요한 것

| 항목 | 이유 |
|---|---|
| 테스트 선수 정리 | 테스트 선수(1번)는 생성 1회를 사용했고 카드는 비공개 상태다. 행사 전에 실제 선수 데이터로 교체할 때 이 카드와 횟수를 어떻게 할지 Codex와 정해야 한다 |
| 생성 중지 상태 | 리허설을 위해 풀어 둔 상태이고 배포 주소가 실제로 동작한다. 행사 전까지 다시 걸지 결정이 필요하다 |
| 실기기·카카오톡 확인 | 자동화 환경으로는 확인할 수 없다 |
| 로고 | 받은 로고 파일(검은 배경 PNG)에서 흰색·금색·검정 버전을 만들어 썼다. 원본 벡터가 있으면 교체하는 편이 선명하다 |

## 로컬 실행

- `npm run dev` → `http://localhost:5173/nnn-2026-year-end/` (환경 변수가 없으면 Mock)
- Mock 선수 이름: `테스트`, `홍길동` 등 가상 15명. 쿼리 `?fail=1`(생성 실패), `?complete=1`(컬렉션 완성), `?frame=…`, `?cond=…`
- 디자인 검수: `/#gallery`, `/#gallery=all`, `/#gallery=fx`, `/#gallery=back`, `/#gallery=long`
- 개발 서버 전용 `?original=1`: AI 호출 없이 원본 사진 경로를 바로 연다(운영 빌드에서는 동작하지 않음)
