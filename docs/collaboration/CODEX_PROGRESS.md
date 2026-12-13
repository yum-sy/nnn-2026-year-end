# Codex 진행 기록

- 공통 요청·응답 스키마 및 Pages 빌드 구성을 초기화했다. 기준 커밋은 93973c2다.
- 예약·실행 워커, 원자적 카드 교체 및 전처리를 구현했다. Supabase에 api/worker를 배포하고 일반 사용자용 컬렉션 조회, 미등록 선수 거부, 워커 인증 거부를 확인했다.
- Supabase의 함수 업로드 본문 제한을 확인해 이미지 코덱을 private Storage로 옮겼다. 코드 변경은 6ae4a68에 있다.
- 승인 데이터 동기화 API 및 시트 생성 스크립트를 cb8ca78에서 통합했다. 로컬 DB에서 기존 UUID·횟수·카드·공개 설정 유지와 이름 중복 시 일괄 롤백을 검사했다.
- Claude Code 연동 시 [공통 계약](../API_CONTRACT.md)의 현재 카드, activeJobId, 재요청 UUID, 만료된 signed URL의 재발급 규칙을 확인한다.
