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
