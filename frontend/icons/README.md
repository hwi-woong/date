# 앱 아이콘

- `default/`: 기본 아이콘 원본. `../public/`에 복사된 파일이 현재 실제로 쓰입니다.
- `../public/icons/xmas2026/`: 2026년 크리스마스 산타 모자 아이콘. 지금은 쓰지 않지만, 이전 설치에서 참조하므로 경로를 유지합니다.

아이콘을 바꿀 때는 `index.html`, `public/manifest.webmanifest`, `public/sw.js`의 아이콘 주소 끝 `?v=...` 값도 함께 바꿔 휴대폰이 새로 받게 하세요.
