# hilog 💕

커플이 데이트 일정을 **캘린더**로 관리하고, 그날의 **사진·동영상**을 인스타그램처럼 올려 추억하는 플랫폼.

## 구조

```
backend/   Express + TypeScript + Prisma(PostgreSQL) — REST API
frontend/  React + Vite + TypeScript — 모바일 우선 웹앱
```

사진·영상은 브라우저가 서명된 URL로 저장소(Cloudflare R2, 로컬 개발 시 `backend/uploads`)에 직접 올리고, 조회도 서명된 URL로만 가능합니다.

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

| 역할 | 서비스 |
|---|---|
| 프론트 | Vercel (`frontend/`) |
| 백엔드 + DB | Railway (`backend/` + Postgres) |
| 사진·영상 | Railway 볼륨 (기본) 또는 Cloudflare R2 |

사진·영상은 기본으로 Railway 볼륨에 저장합니다. 나중에 용량이 커지면 R2 환경 변수만 넣으면 R2로 전환됩니다 (기존 파일은 옮겨야 함).

### 1. (선택) Cloudflare R2
1. Cloudflare 대시보드 → R2 → 버킷 생성 (예: `hilog-media`, 공개 접근 끔)
2. 버킷 → 설정 → CORS 정책:
   ```json
   [{ "AllowedOrigins": ["https://<vercel-도메인>", "http://localhost:5173"],
      "AllowedMethods": ["GET", "PUT"], "AllowedHeaders": ["Content-Type"], "MaxAgeSeconds": 3600 }]
   ```
3. R2 → API 토큰 관리 → 토큰 생성 (권한: 객체 읽기 및 쓰기, 해당 버킷만) → Access Key ID / Secret 복사
4. 계정 ID는 R2 개요 페이지 오른쪽에 표시

### 2. Railway (백엔드)
1. New Project → Deploy from GitHub repo → 이 레포 선택
2. 서비스 Settings → Root Directory: `backend` (빌드/시작 명령은 `backend/railway.json`)
3. `+ New` → Database → PostgreSQL 추가
4. 백엔드 서비스 → Settings → Volumes → 볼륨 추가, 마운트 경로 `/data`
5. 백엔드 서비스 Variables:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `JWT_SECRET` = 랜덤 긴 문자열
   - `CLIENT_ORIGIN` = `https://<vercel-도메인>`
   - `PUBLIC_API_URL` = Railway 도메인 (볼륨 저장 시 사진 주소에 사용)
   - `UPLOAD_DIR` = `/data/uploads` (볼륨 경로)
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` = 휴대폰 알림용 키. `cd backend && npx web-push generate-vapid-keys`로 만들기
   - (R2 사용 시) `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`
   - `KAKAO_REST_API_KEY`, `KAKAO_CLIENT_SECRET`, `KAKAO_REDIRECT_URI` = `https://<vercel-도메인>/auth/kakao/callback`
6. Settings → Networking → Generate Domain → 주소 복사 (예: `https://hilog-api.up.railway.app`)
7. 배포 시 `prisma migrate deploy`로 DB 테이블이 자동 생성됩니다. `/api/health`에서 저장소 종류 확인

### 3. Vercel (프론트)
1. Add New → Project → 이 레포 Import
2. Root Directory: `frontend` (Framework: Vite 자동 인식)
3. Environment Variables: `VITE_API_URL` = Railway 주소
4. 배포 후 Vercel 도메인을 Railway `CLIENT_ORIGIN`, (R2 사용 시) R2 CORS, 카카오 콘솔(사이트 도메인·Redirect URI)에 등록

## 카카오 설정 (로그인 + 장소 검색)

1. https://developers.kakao.com → 내 애플리케이션 → 애플리케이션 추가
2. 앱 설정 → 플랫폼 → Web 사이트 도메인에 `http://localhost:5173` 등록
3. 카카오 로그인 → 활성화 ON, Redirect URI에 `http://localhost:5173/auth/kakao/callback` 등록
4. 동의항목 → 닉네임·프로필 사진 설정
5. `backend/.env`에 `KAKAO_REST_API_KEY` (앱 키 → REST API 키) 입력, 보안 → Client Secret을 켰다면 `KAKAO_CLIENT_SECRET`도 입력

> 같은 REST API 키로 장소 검색(카카오 로컬 API)도 동작합니다. 키가 없으면 장소는 이름만 직접 입력돼요.

> 인스타그램 계정 자체로 로그인(OAuth)은 비즈니스/크리에이터 계정만 가능해서, 아이디만 로그인 ID로 사용합니다.

## 기능 (MVP)

- 인스타그램 아이디(@handle)로 가입·로그인, 카카오 로그인
- 자동 로그인: 액세스 토큰(15분) + 리프레시 토큰(60일, 사용할 때마다 연장·회전)
- 앱 시작 시 2초 hilog 스플래시
- 커플 연결: 한 명이 커플 공간을 만들면 8자리 초대 코드 발급 → 연인이 코드로 합류
- 사귄 날 설정 → D-day 표시
- 캘린더: 월별 보기, 날짜 칸에 그날 추억 썸네일·일정 표시, 날짜 탭 → 일정/추억 시트
- 데이트 일정 CRUD (제목·날짜·시간·장소·메모)
- 장소: 장소명 검색 또는 현재 위치 주변 장소(음식점·카페·명소·문화시설) 선택 → 주소·좌표 저장, 카카오맵 링크
- 추억 게시물: 사진/동영상 최대 10개, 캡션·장소·일정 연결, 업로드 진행률
- 피드(무한 스크롤), 좋아요, 댓글, 프로필 그리드
- 프로필에 인스타그램 링크, 게시물을 휴대폰 공유 시트로 인스타 등에 공유
- DM (하단 탭): 연인과 실시간 대화, 사진·영상 보내기, 게시물 공유, 읽음 표시, 더블탭 하트, 보내기 취소
- 알림 (상단 하트): 연인의 좋아요·댓글·새 추억·새 일정, 새 알림 개수 실시간 표시
- 휴대폰 알림 (웹 푸시): 앱을 닫아도 DM·좋아요·댓글·새 추억·새 일정 알림. 우리 탭 → '휴대폰 알림' 켜기
  - 안드로이드: 크롬에서 바로 켜기 가능
  - 아이폰(iOS 16.4+): Safari 공유 → '홈 화면에 추가' 후, 홈 화면의 hilog에서 켜기
- 홈 화면에 앱처럼 설치 (PWA)

## API 요약

| Method | Path | 설명 |
|---|---|---|
| POST | `/api/auth/signup` · `/api/auth/login` | 가입 / 로그인 (`handle`, `password`) → `{ accessToken, refreshToken, user }` |
| POST | `/api/auth/refresh` · `/api/auth/logout` | 토큰 갱신(회전) / 로그아웃 |
| GET · POST | `/api/auth/kakao/url` · `/api/auth/kakao` | 카카오 인가 URL / 인가 코드로 로그인 |
| GET/PATCH | `/api/auth/me` | 내 정보 / 닉네임·아바타 수정 |
| POST | `/api/couple` · `/api/couple/join` | 커플 공간 생성 / 초대 코드로 합류 |
| GET/PATCH | `/api/couple` | 커플 정보 / 사귄 날 수정 |
| GET | `/api/calendar?month=YYYY-MM` | 날짜별 일정·썸네일 요약 |
| CRUD | `/api/events` | 데이트 일정 (`?month=`) |
| POST | `/api/uploads/presign` | 업로드용 서명 URL 발급 (`files: [{name,type,size}]`) |
| GET/POST | `/api/posts` | 게시물 목록(`?month` `?date` `?eventId` `?cursor`) / 생성(JSON, `media: [{key,type}]`) |
| GET/PATCH/DELETE | `/api/posts/:id` | 게시물 |
| POST | `/api/posts/:id/like` | 좋아요 토글 |
| GET/POST | `/api/messages` | DM 목록(`?before=`) / 보내기(`text`·`media`·`postId`) |
| GET | `/api/messages/stream` | 실시간 이벤트 (SSE: message·read·heart·unsend·activity) |
| POST/DELETE | `/api/messages/read` · `/:id/heart` · `/:id` | 읽음 / 하트 / 보내기 취소 |
| GET/POST | `/api/activity` · `/api/activity/seen` | 알림 목록 / 확인 처리 |
| GET | `/api/places/search?query=` · `/api/places/nearby?lat=&lng=` | 장소 검색 / 현재 위치 주변 장소 |
| GET/POST/DELETE | `/api/posts/:id/comments` | 댓글 |

## 앞으로 할 것

- 백엔드를 여러 대로 늘릴 때 실시간 이벤트를 Redis 또는 Postgres LISTEN/NOTIFY로 전환 (지금은 서버 한 대 메모리)
- R2 수명 주기 규칙으로 게시물에 연결되지 않은 업로드 정리
- 이미지 리사이즈/썸네일, 동영상 썸네일 생성
- 기념일 자동 표시 (100일, 1주년 …), 알림
