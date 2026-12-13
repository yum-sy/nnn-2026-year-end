# 행사 운영
설치 및 키 등록은 DEPLOYMENT.md, 선수 등록은 PLAYER_SCHEMA.md를 따른다. 이름 확인은 본인 인증이 아니다. 이름을 아는 사람이 카드 및 생성 횟수에 접근할 수 있으므로 팀 내에서 링크를 공유하고 운영 기간을 제한한다. 사진 처리 동의와 공개 설정은 별개다.

## 가동 및 점검
설정은 SQL Editor에서 event_settings의 id=1 행을 수정한다. enabled는 초기 false, concurrency는 3, call_limit은 50, failure_limit은 3이다. 모델 변경은 OPENAI_IMAGE_MODEL Secret으로 한다. 호출 예약에는 실패와 재시도가 포함된다. 한도 도달 후 원본 모드는 참가자가 명시적으로 선택할 수 있다. 원본 재첨부가 필요하다.
```sql
select * from event_settings;
select status,error,count(*) from generation_jobs group by status,error;
select number,count,failures,visible from players order by number;
select bucket,count(*) from cleanup group by bucket;
update event_settings set enabled=true where id=1;
-- 신규 예약과 실행 중지. 이미 시작된 호출은 종료될 수 있다.
update event_settings set enabled=false where id=1;
```
행사 전에 npm test로 별도 PostgreSQL 클러스터에서 15인 예약과 45회 상한을 검증한다. 실제 키로 시험하기 전 테스트 사진 동의 및 유료 호출 규모를 확인한다. 15명이 동시에 시작하면 동시 실행 3 기준 다섯 묶음이다. 예상 소요 시간은 대략 다섯 번의 단일 생성 시간과 각 묶음의 스케줄 대기(최대 약 15초) 합계이며 재시도나 장애 시 더 길어진다. Free 함수는 최대 150초, CPU 2초, 메모리 256MB이므로 실제 사진 크기와 재인코딩의 CPU 시간을 리허설한다. 워커의 외부 요청 타임아웃은 100초다. 실패 시 기존 카드가 유지된다. 새 작업은 사용자가 다시 요청한다.

워커는 429에서만 자동 재시도한다. 첫 재시도는 30초, 두 번째는 60초 이상 대기하며 서비스의 Retry-After도 따른다. 안내된 대기 시간이 5분을 넘거나 세 번째 시도에서 제한되면 RATE_LIMITED로 종료한다. 429가 증가하면 동시 실행 수를 낮춘다. 고착 시 cron.job_run_details, net._http_response, Vault 값, 함수 로그와 작업 started를 확인한다. 3분 지난 작업은 워커가 회수한다. 응답 불명 작업을 수동으로 QUEUED로 바꾸면 중복 비용이 생길 수 있다. 실패 예산은 원인 해결 후 대상 선수만 조정한다. cleanup이 줄지 않으면 Storage 권한과 worker 로그를 확인한다.

## 보관 및 삭제
공개 철회는 해당 선수의 visible=false로 반영한다. 발급된 URL은 5분간 유효할 수 있다. 삭제 요청 시 해당 선수의 생성을 먼저 비활성화하고 대기/진행 중인 작업이 종결된 뒤 카드 경로를 cleanup에 넣고 같은 트랜잭션에서 card=null, visible=false를 설정한다. 성공 횟수는 유지된다. 최종 보관 기간은 팀장이 정한다. 행사 종료 후 enabled=false로 설정하고 활성 작업과 cleanup 잔량을 확인한다. 영구 폐기 시 private 버킷 객체를 Storage API로 제거한 뒤 관련 DB 레코드를 삭제한다. 다운로드된 파일은 회수할 수 없다.

## 로컬 HTTP 리허설
PostgREST 실행 파일을 PATH에 두거나 POSTGREST_BIN에 경로를 지정한다. npm ci 후 아래 명령을 실행한다.

```sh
npx deno cache --config supabase/functions/deno.json supabase/functions/{api,worker}/index.ts
npm run test:http
```

검사는 임시 PostgreSQL, PostgREST와 두 실제 Edge 핸들러를 로컬에서 실행한다. Storage 및 이미지 공급자는 로컬 HTTP 모의 서버를 사용한다. 15인 동시 업로드, 재접속, 작업 상태, 공개 동의, 서명 URL 응답 구조, 원본 대체, 성공 후 이전 이미지 접근 종료 및 임시 원본 정리를 검증한다. 실제 카드 생성과 저장소 URL의 만료·CORS는 운영 계정 리허설이 별도로 필요하다. 29161~29165 포트를 테스트 동안 사용한다.
