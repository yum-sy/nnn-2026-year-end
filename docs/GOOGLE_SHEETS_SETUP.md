# 최초 설정
1. Google Drive에서 공유 범위가 **제한됨**인 빈 스프레드시트를 만든다. 팀장 및 신뢰하는 운영자만 편집 권한을 부여한다.
2. **확장 프로그램 → Apps Script**에서 기본 Code.gs를 저장소의 google-sheets/Code.gs 전체로 교체하고 저장한다. 프로젝트 시간대는 서울로 지정한다.
3. 함수 선택에서 **setupTemplate**을 실행하고 권한을 승인한다. 시트를 다시 열면 **NNN 관리** 메뉴가 나타난다. 빈 기본 탭은 필요하면 삭제한다. 초기화 재실행은 입력값을 유지하고 참조 수식과 검증 규칙을 복원한다.
4. Apps Script **프로젝트 설정 → 스크립트 속성**에 SUPABASE_SYNC_URL과 NNN_SYNC_SECRET를 추가한다. URL은 https://cjoiqriwknboynnqopel.supabase.co/functions/v1/sync-players 이다. 이 Mac의 프로젝트 디렉터리에서 아래 명령을 실행해 전용 키만 복사한 뒤 속성 값에 붙여넣는다. 이후 다른 텍스트를 복사하여 클립보드를 비운다.
```sh
sed -n 's/^NNN_SYNC_SECRET=//p' .env.sync | tr -d '\n' | pbcopy
```
5. 검수할 데이터를 작성하고 **선수 데이터 유효성 검사**를 실행한다. 이 메뉴는 작성 중인 선수의 미입력 항목까지 표시한다. **검수 완료 선수 동기화**는 APPROVED만 처리하며 승인된 선수의 오류가 있으면 전체 반영을 중단한다. 결과는 동기화 기록 탭에서 확인한다.
6. Sheets 연결 장애 시 마지막으로 내보낸 승인 JSON을 저장소 밖이나 data/private에 저장하고 아래 명령을 사용한다. 같은 전용 API와 검증·트랜잭션을 사용한다.
```sh
node --env-file=.env.sync scripts/import.ts data/private/approved.json --apply
```
Script Properties는 편집자에게 보일 수 있다. 소유권 이전이나 편집자 변경 시 전용 키를 새 난수로 생성한 뒤 Supabase Secrets, 로컬 .env.sync 및 Script Properties를 함께 갱신한다. 프로필 동기화는 행사 생성 기능을 켜지 않는다.

## 검증 범위
가상 15인 데이터로 행 재정렬, 미검수 제외, 잘못된 능력치와 필수 항목의 좌표 표시를 검사했다. 로컬 PostgreSQL에서는 신규 15인 등록, 이름 변경, 동일 요청 재전송, 중복 이름에 따른 전체 롤백, 기존 UUID·카드·생성 횟수·공개 상태 보존, 예약된 작업과 다음 카드의 프로필 적용 시점을 검사했다. 배포된 API에서는 인증 실패, 스키마 오류, 승인 선수 0명인 정상 요청과 동일 요청 재전송을 점검했다.

실제 Google 계정의 메뉴, 수식, 드롭다운, 권한 승인과 운영 계정에서의 왕복 동기화는 별도 확인이 필요하다. 최초 사용 시 비공개 사본에서 3PT/MID-RANGE/FREE THROW에 90/91/93을 입력해 SHO가 91인지 확인한다. 100이나 1.5 입력 거부, 이름 변경 후 타 시트 이름 갱신, 템플릿 재실행 후 입력값 보존도 점검한다.
