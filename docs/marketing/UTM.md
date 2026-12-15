# UTM 규칙 (SiteKPI 바깥에 거는 링크)

2026-12-10 · GA4에서 「세션 소스 / 매체 / 캠페인」으로 보인다. HQ 「SiteKPI 이용자」도 첫 페이지 URL의 UTM을 읽어 출처를 「X · 초안 슬러그」처럼 보여 준다(`track.js` pv → `visitlog._origin`, 출처별 인원은 API `sources`). UTM이 없으면 다른 사이트 도메인, 그것도 없으면 「직접」.

## 규칙 3개

1. **아래 표의 값만 쓴다.** 소문자, 영어, 띄어쓰기 없이 `_`. 표에 없는 경로가 생기면 먼저 이 표에 한 줄 추가.
2. **사이트 안의 링크에는 붙이지 않는다.** (내부 링크에 붙이면 GA4가 새 방문으로 세어 숫자가 망가진다)
3. **같은 경로 안에서 무엇을 구분하고 싶으면 `utm_content`.** 게시물 슬러그, 버튼 위치 등.

## 값 표

| 경로 | utm_source | utm_medium | utm_campaign | utm_content | 붙이는 곳 |
|---|---|---|---|---|---|
| X 자동 게시 | `x` | `social` | `x_post` | 초안 슬러그 (`content/x/*.md`) | 자동: `scripts/post_to_x.py` → `scripts/utm.py` |
| 보드 공유 링크 | `sitekpi_share` | `share` | `board_share` | — | 자동: `sitekpi/share.py` |
| Google 검색 광고 | `google` | `cpc` | `ga4_intent_14d` (캠페인마다) | 광고 그룹 (선택) | 손으로: Google 광고의 최종 URL |
| (예약) LINE | `line` | `social` | 캠페인 이름 | — | 손으로 |
| (예약) 주간 메일 | `mail` | `email` | `weekly` · `change` · `effect` | — | 메일 구현 때 (`docs/design/weekly-mail.md`) |
| (예약) Reddit 등 | 사이트 이름 | `social` | 캠페인 이름 | 게시물 | 손으로 |

## 손으로 붙일 때

`https://sitekpi.net/경로?utm_source=…&utm_medium=…&utm_campaign=…` — 이미 `?`가 있으면 `&`로 이어 붙인다. 붙인 뒤 시크릿 창에서 열어 GA4 실시간 보고서의 「소스/매체」에 나오는지 확인.

## X 초안을 쓸 때

`url:`에는 **UTM 없이** 주소만 쓴다(`https://sitekpi.net/glossary`). 게시할 때 스크립트가 자동으로 붙인다. 이미 `utm_`가 있으면 손대지 않는다.

## 내부 방문 빼기

운영자·테스트용 브라우저는 한 번 `https://sitekpi.net/?internal=1`을 열어 둔다(되돌리기: `?internal=0`). 그 브라우저의 방문은 HQ 숫자에서 빠지고(`excluded.internal`), GA4에는 `traffic_type=internal`이 붙는다. 브라우저·기기마다 따로 한 번씩.
