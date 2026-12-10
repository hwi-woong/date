# 앱 아이콘

- `default/`: 기본 아이콘
- `../public/icons/xmas2026/`: 이번 시즌 설치용 산타 모자 아이콘

`public/favicon.svg`가 시즌 아이콘의 벡터 원본입니다. maskable PNG는 배경을 채우고 그림만 중심에서 80%로 줄여 둥근 아이콘에서도 잘리지 않게 합니다.

시즌이 끝나면 `default/`의 이미지와 favicon을 `public/`으로 복사하고,
`index.html`, `public/manifest.webmanifest`, `public/sw.js`의 아이콘 경로를 기본 파일로 돌립니다. 이전 설치에서 참조하는 시즌 경로는 유지합니다.
