# hilog 💕

커플이 데이트 일정을 **캘린더**로 관리하고, 그날의 **사진·동영상**을 인스타그램처럼 올려 추억하는 플랫폼.

## 구조

```
backend/   Express + TypeScript + Prisma(SQLite) — REST API, 파일 업로드
frontend/  React + Vite + TypeScript — 모바일 우선 웹앱
```

## 실행

```bash
# 백엔드 (http://localhost:4000)
cd backend
cp .env.example .env
npm install
npm run db:push
npm run dev

# 프론트엔드 (http://localhost:5173) — /api, /uploads 는 백엔드로 프록시
cd frontend
npm install
npm run dev
```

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
| GET/POST | `/api/posts` | 게시물 목록(`?month` `?date` `?eventId` `?cursor`) / 업로드(multipart `files`) |
| GET/PATCH/DELETE | `/api/posts/:id` | 게시물 |
| POST | `/api/posts/:id/like` | 좋아요 토글 |
| GET | `/api/places/search?query=` · `/api/places/nearby?lat=&lng=` | 장소 검색 / 현재 위치 주변 장소 |
| GET/POST/DELETE | `/api/posts/:id/comments` | 댓글 |

## 앞으로 할 것

- 업로드 파일 접근 제어 (현재 `/uploads`는 파일명만 알면 열림) → S3 + 서명 URL
- 이미지 리사이즈/썸네일, 동영상 썸네일 생성
- 기념일 자동 표시 (100일, 1주년 …), 알림
- 운영 DB를 PostgreSQL로 전환
