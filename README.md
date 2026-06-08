# 무료 이미지 압축기

브라우저에서 JPG, PNG, WebP 이미지를 압축하고 다운로드할 수 있는 정적 웹사이트입니다. 서버, 데이터베이스, 로그인 기능 없이 HTML, CSS, JavaScript만 사용합니다.

## 주요 기능

- JPG, PNG, WebP 이미지 업로드
- 드래그 앤 드롭과 파일 선택 지원
- 여러 이미지 순차 압축
- 품질 조절, 출력 형식 선택, 최대 가로폭 리사이즈
- 압축 전후 용량, 절약 용량, 감소율 표시
- 개별 다운로드와 JSZip 기반 ZIP 다운로드
- About, Privacy, Contact, FAQ, Guide 페이지 포함
- sitemap.xml, robots.txt 포함

## 파일 구조

```text
.
├── index.html
├── style.css
├── script.js
├── about.html
├── privacy.html
├── contact.html
├── faq.html
├── guide.html
├── sitemap.xml
├── robots.txt
└── README.md
```

## 로컬 실행 방법

정적 파일만 사용하므로 `index.html`을 브라우저에서 열면 바로 확인할 수 있습니다. 다운로드 동작까지 더 정확히 확인하려면 간단한 로컬 서버로 실행하는 것을 권장합니다.

```bash
python -m http.server 8000
```

브라우저에서 `http://localhost:8000`으로 접속합니다.

## Cloudflare Pages 배포 방법

1. 이 폴더를 GitHub 저장소에 업로드합니다.
2. Cloudflare Pages에서 해당 저장소를 연결합니다.
3. Framework preset은 `None` 또는 정적 사이트 설정을 선택합니다.
4. Build command는 비워두고, Output directory는 루트 또는 `/`로 설정합니다.
5. 배포 후 실제 도메인으로 접속해 업로드, 압축, 다운로드, 모든 메뉴 링크를 확인합니다.

## 배포 전 수정할 항목

- `index.html`과 각 콘텐츠 페이지의 canonical URL을 실제 도메인으로 변경하세요.
- `sitemap.xml`과 `robots.txt`의 `https://example.com`을 실제 도메인으로 변경하세요.
- `contact.html`의 `your-email@example.com`을 실제 운영자 이메일로 바꾸세요.
- AdSense 광고 코드는 승인 후 광고 placeholder 위치에 직접 삽입하세요. 현재 파일에는 실제 광고 코드가 없습니다.

## 개인정보 안내

이 사이트는 이미지를 서버에 업로드하지 않습니다. 사용자가 선택한 이미지는 브라우저 안에서만 처리되며, 압축 결과도 사용자의 기기에서 생성됩니다.
