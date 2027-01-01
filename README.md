# 박호성 개인 소개 페이지

AI 개발자 박호성의 개인 소개 페이지입니다.

🔗 **사이트**: [https://indra622.github.io](https://indra622.github.io)

## 소개

음성인식과 자연어처리(NLP)를 전문으로 하는 AI 개발자입니다.

- 현재: 삼성화재 AX개발파트
- 이전: KB국민은행 금융AI센터
- 학력: 서강대학교 음성인식 전공 박사

## 기술 스택

- **블로그 엔진**: Jekyll (GitHub Pages)
- **테마**: Clean Blog (커스터마이징)
- **폰트**: Pretendard
- **스타일**: SCSS/CSS
- **기능**: 다크모드, 반응형 디자인

## 로컬 실행

### 사전 요구사항

- Ruby (2.7 이상)
- Bundler
- Jekyll

### 설치 및 실행

```bash
# 의존성 설치
bundle install

# 로컬 서버 실행
bundle exec jekyll serve

# 브라우저에서 접속
# http://localhost:4000
```

### 빌드

```bash
bundle exec jekyll build
```

빌드된 사이트는 `_site` 디렉토리에 생성됩니다.

## 주요 파일 구조

```
.
├── _posts/              # 블로그 포스트
├── _layouts/            # 페이지 레이아웃
├── _sass/               # SCSS 스타일시트
├── _data/               # 경력 및 학력 데이터
├── assets/              # 정적 파일 (CSS, JS, 이미지)
├── img/                 # 이미지 파일
├── index.html           # About Me (메인 페이지)
├── posts/               # 블로그 목록 페이지
└── _config.yml          # Jekyll 설정 파일
```

## 연락처

- Email: indra622@gmail.com
- GitHub: [@indra622](https://github.com/indra622)
- LinkedIn: [indra622](https://www.linkedin.com/in/indra622)

## 라이선스

테마는 MIT 라이선스를 따릅니다. 블로그 콘텐츠의 저작권은 박호성에게 있습니다.

## 호성튜브 연동

공통 메뉴는 소개, 작업, 교육, 연재, 호성튜브, 연락 순서다. 영문 소개에서도 호성튜브는 한국어로 쓴다. 홈의 연재 아래에서 오늘의 문장과 영상으로 바로 이동할 수 있다.

`assets/tube.js`가 같은 출처의 `/hosungtube/daily.json`에서 배포 ID를 읽고 `/hosungtube/assets/{releaseId}/daily.mjs`를 불러온다. 인용 목록, 한국 날짜 계산, 새 글 우선순위는 호성튜브가 제공한다. 이 저장소에서 따로 문장을 편집하지 않는다.

호성튜브를 갱신할 때는 새 자산 폴더, `hosungtube/index.html`, `hosungtube/daily.json`을 함께 반영한다. 예전 HTML을 보는 방문자를 위해 이전 자산은 남긴다. 배포를 되돌릴 때도 두 진입 파일을 같은 버전으로 맞춘다. 홈페이지에서는 플레이어를 넣지 않고 영상 썸네일만 요청한다.

`bundle exec ruby test/site_regression_test.rb`로 메뉴, 빌드 결과와 기본 링크를 검사한다.
