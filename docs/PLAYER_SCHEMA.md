# 선수 등록
data/examples/players.json은 가상 15인 import 양식이다. 복사본은 data/private/players.json에 저장한다. 팀장이 이름, 번호, 소개, 초상 연출 및 두 가지 스킬을 검수한다. 이름은 앞뒤 공백을 제거하고 NFC로 정규화한다. shared/schemas.ts가 필수 필드와 허용 범위를 정의한다. 수정 시 기존 UUID와 playerNumber를 유지한다.

검사: node scripts/import.ts data/private/players.json

반영: node --env-file=.env scripts/import.ts data/private/players.json --apply

검증 후 하나의 upsert 요청으로 프로필 필드만 반영한다. 기존 카드에는 생성 당시 스냅샷이 표시된다.
