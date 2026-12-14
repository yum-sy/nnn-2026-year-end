# 행사 운영
설치 및 키 등록은 DEPLOYMENT.md, 선수 등록은 PLAYER_SCHEMA.md를 따른다. 이름 확인은 본인 인증이 아니다. 이름을 아는 사람이 카드 및 생성 횟수에 접근할 수 있으므로 팀 내에서 링크를 공유하고 운영 기간을 제한한다. 사진 처리 동의와 공개 행사 설정은 event_settings의 id=1 행에서 관리한다. AI 호출 예산은 100회이고, 재시도도 호출을 예약할 때 포함한다. 선수별 failures는 장애 점검용 누계다. 성공 3회 제한은 유지한다. 생성이 켜져 있고 예산이 남아 있으면 AI가 기본이며, AI 실패 후 참가자는 원본 대체를 선택할 수 있다. 전체 예산 소진 시 원본 모드만 제공한다.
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

워커는 429에서만 자동 재시도한다. 첫 재시도는 30초, 두 번째는 60초 이상 대기하며 서비스의 Retry-After도 따른다. 안내된 대기 시간이 5분을 넘거나 세 번째 시도에서 제한되면 RATE_LIMITED로 종료한다. 429가 증가하면 동시 실행 수를 낮춘다. 고착 시 cron.job_run_details, net._http_response, Vault 값, 함수 로그와 작업 started를 확인한다. 3분 지난 작업은 워커가 회수한다. 응답 불명 작업을 수동으로 QUEUED로 바꾸면 중복 비용이 생길 수 있다. 선수별 실패 누계로 반복 장애를 확인한다. cleanup이 줄지 않으면 Storage 권한과 worker 로그를 확인한다.

## 모델 선택과 행사 예산

2026-12-14 확인 기준이다. 워커는 참조 사진 1장을 `gpt-image-2.6-flare`의 이미지 편집 API에 보내고, 카드 비율에 맞춘 1024×1536 medium JPEG 1장을 요청한다. Flare는 대화형 이미지 편집과 빠른 생성에 맞춰 제공되는 모델이다. 얼굴 유사성, 화보 품질과 실제 처리 시간은 동의 사진 리허설에서 판정한다. [공식 모델 설명](https://developers.openai.com/api/docs/models/gpt-image-2.6-flare) · [이미지 편집 가이드](https://developers.openai.com/api/docs/guides/image-generation)

OpenAI 표준 단가는 100만 토큰당 텍스트 입력 $5, 이미지 입력 $8, 이미지 출력 $30이다. 공식 계산기의 GPT-Image-2.6·medium·1024×1536 설정에서 출력 추정치는 1,132토큰($0.03396)이다. 여기에 호출당 텍스트 입력 300토큰·사진 입력 1,000토큰을 **계획 가정**으로 더하면 1회당 $0.04346이다. 실제 선수별 프롬프트 길이와 사진 입력량은 달라진다. 캐시 할인, 세금, 환율과 다른 API 사용액은 제외했다. [공식 단가](https://developers.openai.com/api/docs/pricing) · [출력 비용 계산기](https://developers.openai.com/api/docs/guides/image-generation#calculating-costs)

| 행사 시나리오 | 비용 산정에 포함한 호출 | 예상 비용(USD) |
|---|---:|---:|
| 동의 사진으로 1장 생성 | 1회 | $0.04346 |
| 15인 첫 생성 | 15회 | $0.65 |
| 15인이 최대 3회씩 성공 | 45회 | $1.96 |
| 재시도 여유분 5회까지 모두 같은 양이 과금되는 경우 | 50회 | $2.17 |

금액은 같은 회당 사용량의 누계다. 100회는 이번 행사의 **호출 예약 한도**이고 청구액 상한은 별도로 보장되지 않는다. 실패·시간 초과·429의 실제 과금량은 요청별로 다를 수 있다. 첫 유료 리허설 비용과 토큰 사용량을 OpenAI 프로젝트 Usage에서 확인하고, 실제 조건의 행사 예상액을 팀장이 확인한 예산과 대조한다. 리허설에서 같은 프로젝트의 운영 호출 한도를 사용한 경우 `event_settings.calls`에 남은 수량도 함께 확인한다.

Supabase Free를 유지하고 포함량에 여유가 있으면 행사 예상 추가 비용은 **$0**이다. Free 기준 파일 저장 1GB, DB 500MB, 월 일반 egress 5GB와 캐시 egress 5GB, Edge 호출 50만 회다. 참가자 수만으로 전송량을 정할 수 없으므로 리허설 전후 Usage에서 사진 크기, 컬렉션 반복 열람, 폴링 및 스케줄러 사용분을 포함해 확인한다. 행사 전에는 무료 프로젝트의 휴면 상태도 확인한다. [Supabase 공식 요금](https://supabase.com/pricing)

## 리허설에서 가동 여부 결정

1. 팀장이 동의한 사진, 허용 호출 수와 비용, 행사에서 허용할 대기 시간을 확인한다. OpenAI 프로젝트의 해당 모델 분당 이미지·토큰 한도와 남은 예산을 확인한 뒤 단일 유료 편집부터 시작한다. [OpenAI 계정 한도](https://platform.openai.com/settings/organization/limits)
2. 테스트 카드가 실제 얼굴을 알아볼 수 있고 머리·상체가 잘리지 않으며, 설정한 유니폼·구도에 맞는지 팀장이 확인한다. 실제 휴대전화에서 서명 URL 새로고침과 Canvas 다운로드, 비공개 전환을 확인한다.
3. 허용한 테스트 규모에서 동시 실행 3을 시험한다. 각 호출의 대기·생성·저장 시간을 구분하고, 100초 외부 요청 제한에 걸리지 않는지, 429·타임아웃, 원본 정리 지연과 재접속 중복이 생기는지 확인한다. 보수적인 행사 소요 시간은 `ceil(15 / 검증된 동시 실행 수) × (가장 오래 걸린 처리 시간 + 15초 스케줄 간격)`으로 추정한다. 재시도와 할당량 대기는 별도로 더한다. Free Edge의 150초 벽시계 제한을 고려한다. [Supabase 실행 제한](https://supabase.com/docs/guides/functions/limits)
4. 팀장이 품질과 예상 대기 시간을 수용하고 잔여 비용·호출량이 충분하면 **검증한 동시 실행 수**로 개시한다. 429가 잦으면 동시 실행 수를 낮춰 다시 측정한다. 타임아웃·비용·품질 문제가 남으면 생성을 중지하고 해결 후 재개한다. AI 장애 중에도 원본 모드를 운영하려면 참가자가 직접 원본 사용을 선택해야 한다.

## 행사 직전 테스트 카드 초기화

운영자가 행사 전 테스트 카드를 모두 비우기로 확정한 시점에만 실행한다. 먼저 생성을 중지하고 대기·처리 작업이 없는지 확인한다. 다음 트랜잭션은 선수 명단을 보존하고 기존 이미지 삭제를 cleanup에 예약한다. 완료 후 운영자가 생성을 재개한다.

```sql
begin;
lock table public.players, public.generation_jobs, public.event_settings in share row exclusive mode;
do $$ begin
 if (select enabled from public.event_settings where id=1) or exists
    (select 1 from public.generation_jobs where status in ('QUEUED','PROCESSING')) then
   raise exception 'Stop generation and drain pending jobs before reset';
 end if;
end $$;
insert into public.cleanup(bucket,path)
 select 'portraits', card->>'path' from public.players where card->>'path' is not null
 on conflict do nothing;
delete from public.generation_jobs;
update public.players set card=null, visible=false, count=0, failures=0;
update public.event_settings set calls=0 where id=1;
commit;
```

## 보관 및 삭제
공개 철회는 해당 선수의 visible=false로 반영한다. 발급된 URL은 5분간 유효할 수 있다. 삭제 요청 시 해당 선수의 생성을 먼저 비활성화하고 대기/진행 중인 작업이 종결된 뒤 카드 경로를 cleanup에 넣고 같은 트랜잭션에서 card=null, visible=false를 설정한다. 성공 횟수는 유지된다. 최종 보관 기간은 팀장이 정한다. 행사 종료 후 enabled=false로 설정하고 활성 작업과 cleanup 잔량을 확인한다. 영구 폐기 시 private 버킷 객체를 Storage API로 제거한 뒤 관련 DB 레코드를 삭제한다. 다운로드된 파일은 회수할 수 없다.

## 로컬 HTTP 리허설
PostgREST 실행 파일을 PATH에 두거나 POSTGREST_BIN에 경로를 지정한다. npm ci 후 아래 명령을 실행한다.

```sh
npx deno cache --config supabase/functions/deno.json supabase/functions/{api,worker}/index.ts
npm run test:http
```

검사는 임시 PostgreSQL, PostgREST와 두 실제 Edge 핸들러를 로컬에서 실행한다. Storage 및 이미지 공급자는 로컬 HTTP 모의 서버를 사용한다. 15인 동시 업로드, 재접속, 작업 상태, 공개 동의, 서명 URL 응답 구조, 원본 대체, 성공 후 이전 이미지 접근 종료 및 임시 원본 정리를 검증한다. 실제 카드 생성과 저장소 URL의 만료·CORS는 운영 계정 리허설이 별도로 필요하다. 29161~29165 포트를 테스트 동안 사용한다.
