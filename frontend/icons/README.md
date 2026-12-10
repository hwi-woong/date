# 앱 아이콘

- `default/`: 기본 아이콘
- `christmas/`: 산타 모자 아이콘 (12월)

`frontend/public/`에 있는 아이콘이 실제로 쓰입니다. 크리스마스가 끝나면 `default/`의 파일을 `public/`으로 복사하고,
`index.html`과 `public/manifest.webmanifest`의 아이콘 주소 끝 `?v=...` 값을 바꿔 휴대폰이 새로 받게 하세요.
