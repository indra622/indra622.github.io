---
version: alpha
name: 박호성
description: 음성인식을 연구하고 사람의 판단을 글로 옮기는 개발자의 개인 사이트.
colors:
  primary: "#1846DB"
  ink: "#151820"
  text: "#2D333E"
  muted: "#586170"
  paper: "#FFFFFF"
  line: "#CDD3DF"
  wash: "#EFF4FF"
  dark-primary: "#93B9FF"
  dark-ink: "#F9FAFF"
  dark-text: "#E0E5F0"
  dark-muted: "#B7C1D4"
  dark-paper: "#161A22"
  dark-line: "#475167"
  dark-wash: "#212C40"
typography:
  display:
    fontFamily: Pretendard
    fontSize: 6.25rem
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: -0.05em
  h1:
    fontFamily: Pretendard
    fontSize: 3.75rem
    fontWeight: 800
    lineHeight: 1.28
    letterSpacing: -0.045em
  h2:
    fontFamily: Pretendard
    fontSize: 2rem
    fontWeight: 800
    lineHeight: 1.28
    letterSpacing: -0.045em
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
    fontSize: 1.125rem
    fontWeight: 400
    lineHeight: 1.8
    letterSpacing: -0.018em
  body-mobile:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
    fontSize: 1.0625rem
    fontWeight: 400
    lineHeight: 1.75
  label:
    fontFamily: system-ui
    fontSize: 1rem
    fontWeight: 600
    lineHeight: 1.5
spacing:
  "01": 2px
  "02": 4px
  "03": 8px
  "04": 12px
  "05": 16px
  "06": 24px
  "07": 32px
  "08": 40px
  "09": 48px
  "10": 64px
  "11": 80px
  "12": 96px
  "13": 160px
components:
  reading-column:
    width: 720px
    typography: "{typography.body}"
  selected-word:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.paper}"
  navigation:
    typography: "{typography.label}"
    height: 44px
---

# 박호성

## Overview

첫 화면에는 박호성을 떠올릴 때 남았으면 하는 직업 키워드 ‘음성인식, 금융 AI, AI 교육’을 같은 크기, 같은 줄 간격으로 가장 크게 쓴다. 전문 분야인 음성인식에만 파란색을 쓴다. 박호성이 펜을 든 채 옆 사람의 이야기를 듣는 모습을 그렸다. 초상 옆의 선은 박사과정에서 연구한 음성인식 그래프에서 따왔다. 그 아래에서 2020년 블로그 글에 쓴 예문을 직접 바꿔 볼 수 있다. ‘안’을 넣으면 길이 한 번 더 꺾인다.

## Colors

본문은 흰 종이 위에 진한 먹색으로 쓴다. 파란색은 필기선, 선택한 어절, 링크에 쓴다. 긴 글 안의 링크에는 밑줄도 남긴다. 어두운 화면에서는 잉크색을 밝게 바꾸고 초상은 원래 색을 유지한다.

## Typography

한글이 끊기는 지점을 어절 단위로 정한다. 제목은 Pretendard ExtraBold, 본문은 기기의 한글 글꼴이다. 표의 크기는 넓은 화면 기준이며 제목은 화면에 맞춰 줄인다. 링크나 긴 영문이 한 줄보다 길 때만 단어 안쪽에서 줄을 나눈다.

제목에는 [Pretendard 1.3.9 공식 서브셋](https://github.com/orioncactus/pretendard/tree/v1.3.9/packages/pretendard/dist/web/static/woff2-subset)을 그대로 쓴다. 배포 조건은 [SIL OFL 1.1](assets/fonts/OFL.txt)에 있다. 본문과 코드는 별도 폰트를 받지 않는다.

## Layout

최대 너비는 1160px이다. 홈은 왼쪽 문장과 오른쪽 초상을 같은 폭으로 놓는다. 아래에서는 말과 설명이 같은 경계에서 만난다. 긴 글은 왼쪽에 제목과 목차를 두고 오른쪽에 본문을 둔다. 블로그 글은 최대 720px 한 단으로 읽는다.

1056px 미만에서는 목차를 본문 위로 올린다. 800px 이하에서는 영문 메뉴도 접히지 않게 두 줄을 쓴다. 672px 미만에서는 홈의 문장, 초상, 예문을 한 단으로 놓는다. 가장자리는 24px, 폭이 360px보다 좁으면 16px을 비운다. 간격은 위의 Carbon 척도에서 고른다.

## Elevation & Depth

큰 주제의 경계에는 진한 선을 긋고 같은 주제에 속한 항목 사이에는 옅은 선을 긋는다. 초점은 바깥 윤곽선으로, 주소로 바로 찾아온 항목은 왼쪽 세로선으로 표시한다.

## Shapes

초성 ㅂㅎㅅ을 직접 그려 이름 옆에 둔다. 경로의 시작은 원, 끝은 겹원이다. 제목 밑의 작은 갈래는 홈의 예문을 줄여 그린 것이다. 실제 음성인식 결과나 수치를 나타내지 않는다.

## Components

- 메뉴는 `_data/navigation.yml`, 작업 제목과 홈 노출 여부는 `_data/work.yml`에서 읽는다. 작업 목차도 같은 목록으로 만든다.
- 소개 문단은 `about.html`과 `about-en.html`, 연표는 `_data/career.yml`과 `_data/education.yml`에서 고친다. 교육 자료의 설명과 주소는 `teaching.html`에 둔다.
- 페이지 목차를 추가할 때는 `sections`의 키와 본문의 제목 ID를 맞춘다. 이미 공개된 주소와 ID는 유지한다.
- 동작은 직접 조작하는 항목에 한정한다. 동작 줄이기를 선택하면 정지 상태로 보인다. 스크립트가 없어도 글, 예문, 목차, 자료 링크가 남아야 한다.

## Do's and Don'ts

글은 박호성이 직접 쓴 ‘직접 쓰는 AI교양’ 원문의 말투를 기준으로 ‘~합니다’로 쓴다. 뭘 했는지부터 적고, 로컬이나 레이어처럼 평소 쓰는 기술 용어는 그대로 둔다. ‘~거든요’, ‘~더라고요’로 친한 척하지 않고, ‘A보다 B’, ‘A가 아니라 B’를 반복하지 않으며, 문단을 깨달음이나 교훈으로 끝내지 않는다. 명사만 길게 이어 붙이지 말고 동사로 푼다. 쓴 사람이 하지 않은 말이나 경험을 지어내지 않는다. ‘책이 남긴 생각’의 발췌문은 원문 말투를 그대로 둔다.

사람이 실제로 한 일, 그때 판단한 근거와 확인한 범위를 적는다. 수업에는 실제 강의안, 실험에는 원문을 연결한다. 아직 확인하지 못한 결과와 기여 건수는 쓰지 않는다. 독립 자료는 원래 화면을 유지한다.

## 호성튜브

공통 메뉴의 연재와 연락 사이에 파란 재생 삼각형과 ‘호성튜브’를 둔다. 영문 소개에서도 이 이름을 유지한다. 휴대폰에서는 주요 메뉴 여섯 개를 둘째 줄에 놓는다.

홈에서 연재 다음에는 글과 영상 한 쌍을 소개한다. 제목은 호성튜브 홈으로, 문장과 썸네일은 해당 영상으로 연결한다. 박호성이 공개를 허락한 문장에서 한 구절을 파란색으로 강조한다. 영상은 방문자가 호성튜브로 이동한 뒤에만 재생한다.

문장 영역의 높이와 썸네일의 16:9 자리를 미리 정한다. 데이터를 기다리거나 불러오지 못하면 영상 찾기 안내와 호성튜브 링크를 유지한다. 썸네일이 없으면 재생 기호가 남는다.
