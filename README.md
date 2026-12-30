# hilog 💕

커플이 데이트 일정을 **캘린더**로 관리하고, 그날의 **사진·동영상**을 인스타그램처럼 올려 추억하는 플랫폼.

## 구조

```
backend/   Express + TypeScript + Prisma(PostgreSQL) — REST API
frontend/  React + Vite + TypeScript — 모바일 우선 웹앱
```

사진·영상은 브라우저가 서명된 URL로 저장소에 직접 올리고, 조회도 서명된 URL로만 가능합니다. 저장소는 환경 변수에 따라 자동 선택됩니다: Supabase Storage → Cloudflare R2 → 로컬 디스크(`backend/uploads`) 순.

## 로컬 실행

```bash
# 0) Postgres (Docker Desktop 실행 후)
docker compose up -d

# 1) 백엔드 (http://localhost:4000)
cd backend
cp .env.example .env
npm install
npm run db:migrate
npm run dev

# 2) 프론트엔드 (http://localhost:5173) — /api, /uploads 는 백엔드로 프록시
cd frontend
npm install
npm run dev
```

## 배포

지금 운영 중인 구성 (모두 무료 플랜):

| 역할 | 서비스 | 주소 |
|---|---|---|
| 프론트 | Vercel (`frontend/`) | https://hilog-three.vercel.app |
| 백엔드 | Render 웹 서비스 (`backend/`, 싱가포르, Starter 0.5 CPU) | https://hilog-api.onrender.com |
| DB | Supabase Postgres (싱가포르) | Session pooler로 접속 |
| 사진·영상 | Supabase Storage (비공개 버킷 `media`) | 서명된 URL로만 접근 |

- **배포 방법**: main에 push하면 Vercel(프론트)과 Render(백엔드, GitHub 연결 + Auto-Deploy On Commit) 모두 자동 배포됩니다. Render는 `backend/` 안의 파일이 바뀔 때만 다시 배포합니다.
- **서버 요금제**: Render Starter($7/월, 0.5 CPU)라 잠들지 않습니다. `.github/workflows/keep-awake.yml`(10분마다 `/api/health` 호출)은 무료 요금제로 돌아갈 때를 위해 남겨 둔 것입니다.
- **알림 로그**: Render 로그에서 `push sent`(전송) · `push failed`(실패·이유) · `push skipped`(연인이 앱 보는 중) · `push received on device`(휴대폰 도착 확인)로 알림 흐름을 볼 수 있습니다.
- **업로드 한도**: Supabase 무료 플랜 제한으로 사진 30MB, 동영상 50MB까지.
- **상태 확인**: `GET /api/health` → `{"ok":true,"storage":"supabase"}`

### 1. Supabase (DB + 저장소)
1. 새 프로젝트 생성 (Region: Singapore). DB 비밀번호는 영문·숫자로만 (특수문자는 URL에서 깨짐)
2. Storage → New bucket → 이름 `media`, Public 끔, 파일 크기 제한 50MB
3. Connect → **Session pooler** 연결 문자열 복사 (Render는 IPv6 직접 연결이 안 되므로 pooler 사용)
   `postgresql://postgres.<프로젝트ref>:<DB비밀번호>@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres`
4. Project Settings → API Keys → **secret** 키(`sb_secret_...`) 복사 (예전 `service_role` 키도 가능)

### 2. Render (백엔드)
1. New → Web Service → Public Git Repository에 이 레포 주소 입력
2. Root Directory `backend`, Region Singapore, Compute Starter (Free도 동작하지만 잠들기 때문에 keep-awake 필요)
3. Build Command `npm install && npm run build`, Start Command `npm start` (`prisma migrate deploy` 후 서버 시작 → DB 테이블 자동 생성)
4. Environment Variables:
   - `DATABASE_URL` = 위 Session pooler 문자열
   - `JWT_SECRET` = 랜덤 긴 문자열 (휴대폰 알림 키도 이 값에서 자동으로 만들어짐)
   - `CLIENT_ORIGIN` = `https://hilog-three.vercel.app`
   - `SUPABASE_URL` = `https://<프로젝트ref>.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY` = Supabase secret 키
   - `SUPABASE_BUCKET` = `media`
   - `KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET`, `KAKAO_REDIRECT_URI` = `https://hilog-three.vercel.app/auth/kakao/callback`
   - (선택) `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` — 따로 넣으면 `JWT_SECRET` 대신 이 키로 알림 전송. 바꾸면 기존 알림 구독은 다시 켜야 함

### 3. Vercel (프론트)
1. Add New → Project → 이 레포 Import, Root Directory `frontend` (Vite 자동 인식)
2. Environment Variables: `VITE_API_URL` = `https://hilog-api.onrender.com`, `VITE_KAKAO_JS_KEY` = 카카오 JavaScript 키 (데이트 지도용)
3. 값을 바꾸면 다시 배포해야 반영됩니다 (빌드할 때 코드에 들어감)

### (선택) Cloudflare R2로 저장소 바꾸기
Supabase 변수를 빼고 `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`을 넣으면 R2를 씁니다 (동영상 500MB까지). 버킷 CORS에 Vercel 도메인의 `GET`, `PUT`과 `Content-Type` 헤더를 허용하세요. 기존 파일은 직접 옮겨야 합니다.

## 카카오 설정 (로그인 + 장소 검색)

https://developers.kakao.com 앱 `hilog` 기준:

1. 앱 생성 (대표 도메인 `https://hilog-three.vercel.app`)
2. 제품 설정 → 카카오 로그인 → 사용 설정 ON
3. 앱 → 플랫폼 키 → REST API 키 → 카카오 로그인 리다이렉트 URI에 등록
   - `https://hilog-three.vercel.app/auth/kakao/callback`
   - `http://localhost:5173/auth/kakao/callback` (로컬 개발)
4. 같은 화면 아래 클라이언트 시크릿 → 카카오 로그인 코드가 `KAKAO_CLIENT_SECRET`
5. 카카오 로그인 → 동의항목: 닉네임·프로필 사진 (선택 동의)
6. 제품 설정 → 카카오맵 → 사용 설정 ON (장소 검색, 데이트 지도용)
7. REST API 키는 `KAKAO_REST_API_KEY` — 로그인과 장소 검색(카카오 로컬 API)에 같이 쓰입니다. 키가 없으면 장소는 이름만 직접 입력돼요.
8. 앱 → 플랫폼 키 → JavaScript 키 → JavaScript SDK 도메인에 `https://hilog-three.vercel.app`, `http://localhost:5173` 등록. 키 값은 Vercel의 `VITE_KAKAO_JS_KEY` — 데이트 지도에 쓰입니다.

> 인스타그램 계정 자체로 로그인(OAuth)은 비즈니스/크리에이터 계정만 가능해서, 아이디만 로그인 ID로 사용합니다.

## 구글 로그인 설정
1. Google Cloud Console → API 및 서비스 → OAuth 동의 화면: 앱 이름·지원 메일·개인정보처리방침(`https://hilog-three.vercel.app/privacy`), 범위는 `openid`, `profile`만. 다 되면 **프로덕션으로 게시**
2. 사용자 인증 정보 → OAuth 클라이언트 ID (웹 애플리케이션)
   - 승인된 JavaScript 원본: `https://hilog-three.vercel.app`
   - 승인된 리디렉션 URI: `https://hilog-three.vercel.app/auth/google/callback` (로컬: `http://localhost:5173/auth/google/callback`)
3. Render 환경 변수: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` = 위 리디렉션 URI

## 휴대폰에 설치하기

- **아이폰**: Safari로 https://hilog-three.vercel.app 접속 → 공유 버튼 → **홈 화면에 추가**. 휴대폰 알림은 홈 화면의 hilog로 열어야 켤 수 있어요 (iOS 16.4 이상)
- **안드로이드**: Chrome으로 접속 → 메뉴(⋮) → **홈 화면에 추가** 또는 **앱 설치**

## 기능 (MVP)

- 카카오 또는 구글로 가입·로그인 → 가입 직후 닉네임과 인스타그램 아이디(선택, 건너뛰기 가능) 설정 (구글 버튼은 서버에 `GOOGLE_*` 값이 있을 때만 표시)
  - 아이디·비밀번호 로그인은 개발·테스트용 (`ALLOW_PASSWORD_AUTH=true`, 로컬 개발 화면에서만 보임)
- 프로필 편집: 우리 탭에서 내 사진 누르기 → 사진·닉네임·인스타그램 아이디·생일·전화번호(선택, 연인에게만 보임)
- 자동 로그인: 액세스 토큰(15분) + 리프레시 토큰(60일, 사용할 때마다 연장·회전)
- 앱 시작 시 세션 확인이 끝나면 바로 화면 표시
- 커플 연결: 한 명이 커플 공간을 만들면 8자리 초대 코드 발급 → 연인이 코드로 합류
- 사귄 날 설정 → D-day 표시 (처음 한 번만 정할 수 있고 이후 수정 불가)
- 캘린더: 월별 보기(좌우로 밀어서 달 넘기기), 날짜 칸에 그날 추억 사진 최대 4장(2장이면 2분할, 4장이면 4분할)·일정 표시, 날짜 탭 → 일정/추억 시트
- 데이트 지도 (상단 지도 아이콘): 장소를 넣은 추억·일정을 지도에 사진 핀으로 표시, 핀을 누르면 그곳의 추억 목록 (카카오맵. `VITE_KAKAO_JS_KEY`가 없거나 카카오맵을 불러오지 못하면 OpenStreetMap)
- 데이트 일정 CRUD (제목·날짜·시간·장소·메모)
- 장소: 장소명 검색 또는 현재 위치 주변 장소(음식점·카페·명소·문화시설) 선택 → 주소·좌표 저장, 카카오맵 링크
- 추억 게시물: 사진/동영상 최대 10개, 캡션·장소·일정 연결, 업로드 진행률
- 올린 뒤 고치기: 게시물 오른쪽 위 **수정** → 글·해시태그·장소 (내 게시물). 연인 게시물은 📍 수정/장소 추가로 장소만 고칠 수 있음
- 해시태그: 올릴 때 자주 쓴 태그·추천 태그를 누르거나 직접 입력(최대 10개), 글 속 `#태그`도 자동 저장. 게시물의 태그를 누르면 검색
- 검색 (상단 돋보기): 해시태그(`#카페`)나 장소 이름·지역(`성수`, `영등포`)·글 내용으로 추억 찾기. 자주 쓴 태그와 갔던 곳 목록 제공
- 피드(무한 스크롤), 좋아요, 댓글, 프로필 그리드
- 프로필에 인스타그램 링크, 게시물을 휴대폰 공유 시트로 인스타 등에 공유
- DM (하단 탭): 연인과 실시간 대화, 사진·영상 보내기, 게시물 공유, 더블탭 하트, 보내기 취소
  - 안 읽은 내 메시지 옆에 "1" 표시 (연인이 읽으면 사라짐)
  - 상단 통화 버튼: 연인이 프로필에 전화번호를 넣으면 바로 전화 연결 (카카오에서 전화번호를 받으려면 카카오싱크·사업자 필요해 직접 입력 방식)
  - 채팅방 배경: 색 테마 12가지 또는 앨범 사진 (그 휴대폰에만 저장)
  - 한글 입력 중 보내도 글자가 깨지지 않음 (댓글도 동일)
- 알림 (상단 하트): 연인의 좋아요·댓글·새 추억·새 일정, 새 알림 개수 실시간 표시
- 휴대폰 알림 (웹 푸시): 앱을 닫아도 DM·좋아요·댓글·새 추억·새 일정 알림. 상단 종(설정) → '휴대폰 알림' 켜기. 로그아웃도 설정 화면에 있음, '테스트 알림 보내기'로 확인
  - 앱이 백그라운드로 가면 실시간 연결을 끊어, 아이폰에서도 앱을 닫으면 알림이 감
  - 안드로이드: 크롬에서 바로 켜기 가능
  - 아이폰(iOS 16.4+): Safari 공유 → '홈 화면에 추가' 후, 홈 화면의 hilog에서 켜기
- 기념일·생일 축하 알림: 100일 단위(100일, 200일 …)와 1주년·2주년 … 에 두 사람 모두에게, 생일에는 본인에게 축하 + 연인에게 "오늘은 ○○ 생일", 새해 첫날·크리스마스에는 두 사람 모두에게 알림 (한국 시간 오전 9시 이후 하루 한 번). 캘린더에 기념일·생일 표시, 당일 축하 배너
  - 생일은 가입 직후 화면이나 프로필 편집에서 입력 (선택)
- 커플 기념일 표시: 새해 첫날, 다이어리·발렌타인·화이트·로즈·키스·실버·그린·포토·와인·무비·허그데이(매달 14일), 빼빼로데이, 크리스마스 이브·크리스마스를 캘린더에 연한 분홍으로, 당일엔 배너로 (`frontend/src/lib/celebrations.ts`의 `COUPLE_DAYS`)
- 홈 화면에 앱처럼 설치 (PWA)
- 12월 1일~25일에는 앱 안 로고에 산타 모자 자동 표시 (홈 화면 아이콘은 기본으로 고정, 원본은 `frontend/icons/`)
- 회원 탈퇴: 설정 맨 아래 → "탈퇴" 입력 후 진행
- 이용약관·개인정보 처리방침: `/terms`, `/privacy` (로그인 화면 아래, 설정 → 정보). 운영자 이름·연락처는 `frontend/src/pages/LegalPage.tsx` 맨 위에서 바꿈

## API 요약

| Method | Path | 설명 |
|---|---|---|
| POST | `/api/auth/signup` · `/api/auth/login` | 개발용 가입 / 로그인 (`ALLOW_PASSWORD_AUTH=true` 일 때만) |
| POST | `/api/auth/refresh` · `/api/auth/logout` | 토큰 갱신(회전) / 로그아웃 |
| GET · POST | `/api/auth/kakao/url` · `/api/auth/kakao` | 카카오 인가 URL / 인가 코드로 로그인 |
| GET · POST | `/api/auth/google/url` · `/api/auth/google` | 구글 인가 URL / 인가 코드로 로그인 |
| GET | `/api/auth/providers` | 쓸 수 있는 로그인 방법 (`{kakao, google}`) |
| POST | `/api/auth/me/delete` | 회원 탈퇴 (`confirm: "탈퇴"`). 내 게시물·사진·댓글·좋아요·보낸 DM 삭제, 연인이 있으면 커플 공간 유지 |
| GET/PATCH | `/api/auth/me` | 내 정보 / 닉네임·인스타 아이디·프로필 사진(`avatarKey`)·`birthday`(MM-DD)·`phone`·`profileDone` 수정 |
| POST | `/api/uploads/avatar` | 프로필 사진 업로드용 서명 URL (`type`, `size`) |
| POST | `/api/couple` · `/api/couple/join` | 커플 공간 생성 / 초대 코드로 합류 |
| GET/PATCH | `/api/couple` | 커플 정보 / 사귄 날 설정 (처음 한 번만, 이미 있으면 409) |
| GET | `/api/calendar?month=YYYY-MM` | 날짜별 일정·썸네일 요약 |
| CRUD | `/api/events` | 데이트 일정 (`?month=`) |
| POST | `/api/uploads/presign` | 업로드용 서명 URL 발급 (`files: [{name,type,size}]`) |
| GET/POST | `/api/posts` | 게시물 목록(`?month` `?date` `?eventId` `?cursor`) / 생성(JSON, `media: [{key,type}]`) |
| GET | `/api/posts/search?q=` | 해시태그(`#태그`)·장소·주소·글 내용으로 검색 |
| GET | `/api/posts/map` | 지도용: 좌표가 있는 추억(첫 사진 포함)·일정 |
| GET | `/api/posts/suggest` | 자주 쓴 해시태그·갔던 장소 (검색·올리기 화면용) |
| GET/PATCH/DELETE | `/api/posts/:id` | 게시물 (생성·수정 시 `tags: string[]`) |
| POST | `/api/posts/:id/like` | 좋아요 토글 |
| GET/POST | `/api/messages` | DM 목록(`?before=`) / 보내기(`text`·`media`·`postId`) |
| GET | `/api/messages/stream` | 실시간 이벤트 (SSE: message·read·heart·unsend·activity) |
| POST/DELETE | `/api/messages/read` · `/:id/heart` · `/:id` | 읽음 / 하트 / 보내기 취소 |
| GET/POST | `/api/activity` · `/api/activity/seen` | 알림 목록 / 확인 처리 |
| GET | `/api/places/search?query=` · `/api/places/nearby?lat=&lng=` | 장소 검색 / 현재 위치 주변 장소 |
| GET/POST/DELETE | `/api/posts/:id/comments` | 댓글 |
| GET/POST | `/api/push/key` · `/api/push/subscribe` · `/api/push/unsubscribe` | 휴대폰 알림 키 / 등록 / 해제 |
| POST | `/api/push/test` | 내 기기로 테스트 알림 (결과 반환) |
| POST | `/api/push/ack` | 휴대폰이 알림을 받았다는 확인 (로그용, 로그인 불필요) |

## 앞으로 할 것

- 백엔드를 여러 대로 늘릴 때 실시간 이벤트를 Redis 또는 Postgres LISTEN/NOTIFY로 전환 (지금은 서버 한 대 메모리)
- R2 수명 주기 규칙으로 게시물에 연결되지 않은 업로드 정리
- 사진 상세 보기용 중간 크기 이미지 제공
- 게시물 수정 화면에서 해시태그 바꾸기
- 카카오 비즈 앱 전환 시 생일 자동 입력

### 기존 사진·동영상 썸네일 생성

새 추억은 업로드할 때 브라우저에서 긴 변 320px의 썸네일을 생성합니다. 이전 게시물은 기존 파일로 열 수 있으며, 캘린더와 검색에 쓸 썸네일은 DB 마이그레이션 적용 후 별도로 생성할 수 있습니다.

FFmpeg가 설치되고 DB와 저장소에 연결할 수 있는 환경에서 `backend/`의 `npm run build` 후 `npm run media:backfill`을 실행합니다. 로컬 저장소를 쓰면 백엔드도 실행 중이어야 합니다. 한 번에 최대 100개를 처리하며, 다음 묶음이 있으면 이어서 실행할 명령을 출력합니다.
