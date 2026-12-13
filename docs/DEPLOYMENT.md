# 배포
GitHub Pages 소스는 GitHub Actions다. main 푸시 시 npm ci, 테스트, 타입 검사, Vite 빌드를 거쳐 배포한다. 프런트엔드 라우팅 추가 시 해시 경로를 사용한다.

배포 주소 https://yum-sy.github.io/nnn-2026-year-end/

Supabase Dashboard의 전용 Free 프로젝트에서 Data API를 켜고 신규 테이블 자동 권한 부여는 끈다. CLI에서 아래 명령을 실행한다.
```sh
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
npm ci
gzip -c node_modules/@imagemagick/magick-wasm/dist/x86/magick.wasm > supabase/functions/api/magick.wasm.gz
supabase functions deploy api --use-api
supabase functions deploy worker --use-api
```
Dashboard Edge Function Secrets에 OPENAI_API_KEY, OPENAI_IMAGE_MODEL, ALLOWED_ORIGINS, SESSION_SECRET, WORKER_SECRET를 등록한다. 두 서명/작업 비밀은 독립적으로 생성한 32바이트 이상의 난수로 설정한다. SUPABASE_URL과 SUPABASE_SERVICE_ROLE_KEY는 함수 런타임 제공값이다. Vault에 nnn_worker_url (https://PROJECT_REF.supabase.co/functions/v1/worker) 및 nnn_worker_secret (WORKER_SECRET과 같은 값)을 등록한다. 브라우저 설정은 GitHub Actions Variables에 VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY를 등록한다.

행사 링크 공유 전 실기기에서 카카오톡 미리보기, 외부 브라우저 전환, 사진 선택, Canvas 다운로드, signed URL 갱신을 확인한다.

사진 코덱은 배포 요청의 용량 제한 때문에 private runtime-assets 버킷에서 읽는다. 위에서 압축한 magick.wasm.gz를 Storage Dashboard로 runtime-assets/magick-0.0.47.wasm.gz에 업로드한다.
