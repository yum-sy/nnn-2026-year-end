# 프런트엔드 연동 계약
기본 경로는 VITE_SUPABASE_URL/functions/v1/api. 모든 호출에 apikey 헤더로 publishable key를 전달한다. 개인 API에는 Authorization: Bearer {sessionToken}을 추가한다. JSON 스키마와 응답 필드의 기준은 shared/schemas.ts다.

|메서드와 경로|입력|성공 응답 스키마|
|---|---|---|
|POST /player/verify|JSON name|verified|
|POST /generation/create|multipart photo + createFields. 동의 및 교체 확인은 문자열 true/false|job (202)|
|GET /generation/status?jobId=UUID|개인 토큰|status|
|GET /player/card|개인 토큰|playerState|
|POST /player/visibility|JSON visible (boolean)|visibility|
|GET /collection|공개|collection|

동작 하나에 UUID 하나를 발급하고 재전송에도 같은 값을 유지한다. ORIGINAL 선택 시 원본 사용에 대한 동의를 별도로 UI에서 받는다. 4초마다 조회하며 복귀 시 즉시 조회한다. 네트워크 오류에는 같은 작업을 조회한다. 세션 만료 시 이름을 다시 확인하고 activeJobId 또는 보관한 jobId를 조회한다. 교체된 과거 작업은 성공이어도 card가 null이다. 비공개 슬롯은 playerNumber와 card:null만 반환한다. 이미지 접근 만료 시 카드 또는 컬렉션을 재조회한다. Canvas 이미지는 src 지정 전에 crossOrigin='anonymous'로 설정한다.

## 허용된 이미지 모드
서버는 선수 확인 및 개인 카드 응답에 `allowedImageModes`를 반환한다. 생성 중지 시 빈 배열, 사용 가능한 AI 호출 예산 또는 선수별 실패 허용량이 소진되면 `["ORIGINAL"]`, 그 외에는 `["AI","ORIGINAL"]`이다. 클라이언트는 잔여 생성 횟수와 활성 작업도 별도로 확인한다. 이전 서버 응답이나 기존 Mock에서 필드가 생략될 수 있다.

원본 전용이면 첫 사진 화면에서 원본 사용 동의를 받고 `imageMode=ORIGINAL`로 전송한다. 같은 요청 키의 재전송은 현재 모드가 바뀌어도 기존 작업을 반환한다. 신규 AI 요청이 모드 제한에 걸리면 서버는 Storage 업로드 전에 HTTP 429, `errorCode=RATE_LIMITED`, `retryable=false`, `allowedImageModes=["ORIGINAL"]`을 반환한다. 자동 재시도 없이 원본 동의 화면을 표시한다. 전체 중지 시에는 HTTP 503, `SERVICE_PAUSED`를 반환한다. 대기 중 다른 작업이 마지막 AI 예산을 쓰면 워커의 원자적 호출 제한이 최종 적용된다.
