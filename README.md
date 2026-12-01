# EPIK_playlist_LP

기분 · 날씨 · 시간대를 고르면 에픽하이 곡으로 플레이리스트를 만들고, 턴테이블 위 LP로 들려주는 웹페이지입니다.
같은 기능을 두 가지 디자인으로 만들었습니다.

**바로 열기**: https://bakkssi.github.io/EPIK_playlist_LP/

| Basic | Frutiger Aero |
|---|---|
| ![Basic 스타일](docs/basic.png) | ![Frutiger Aero 스타일](docs/aero.png) |
| 정밀한 아이소메트릭 도면으로 그린 턴테이블. 라이트 · 다크 테마를 따릅니다. | 하늘, 물방울, 유리 광택. 2000년대 후반 감성의 글로시 턴테이블. |

## 기능

- **필터**: 기분(신남 · 설렘 · 차분 · 울적 · 위로), 날씨(맑음 · 흐림 · 비 · 눈), 시간대(아침 · 오후 · 저녁 · 새벽). 시간대는 현재 시각으로 미리 골라 두고, 고른 값은 브라우저에 기억합니다.
- **플레이리스트**: 26곡 중 필터와 맞는 곡을 최대 8곡까지 고르고, 몇 개의 필터와 맞는지 점으로 보여 줍니다.
- **LP 턴테이블**: 곡을 고르면 그 앨범 커버가 레코드 라벨이 됩니다. 톤암(또는 전원 버튼)을 누르면 플래터가 33⅓ RPM으로 돌고, 바늘이 들려 레코드 위로 옮겨진 뒤 내려앉으면서 재생됩니다. 다시 누르면 바늘이 암 레스트로 돌아가며 멈춥니다.
- **전곡 재생**: 에픽하이 공식 YouTube 영상(에픽하이 · Epik High - Topic · STONE MUSIC 채널)으로 끝까지 재생합니다. YouTube 약관에 따라 영상 창이 페이지에 함께 보입니다.
- **플레이 바**: 재생 위치를 끌어서 옮깁니다. Basic 스타일에서는 바늘도 그 홈으로 따라갑니다.
- **음량**: 아래 슬라이더, 음소거 버튼, 그리고 턴테이블 오른쪽 페이더(끌기 · 방향키). 셋이 함께 움직이고, 음량은 브라우저에 기억합니다.
- **효과음**: 디자인마다 다른 소리를 Web Audio로 즉석에서 만듭니다(소리 파일 없음). Basic은 스위치 클릭, 큐 레버, 바늘이 닿는 소리, 레코드 지글거림. Frutiger Aero는 물방울 팝, 유리 핑, 바람 소리, 맑은 차임. 머리말의 효과음 버튼으로 끌 수 있습니다.
- 곡이 끝나면 플레이리스트의 다음 곡을 이어서 재생합니다. 다른 탭에 있어도 이어집니다.

## 음원과 앨범 커버

- **전곡**: [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference). 곡별 영상 ID는 `src/songs.mjs`의 `yt`에 있습니다.
- **대체 재생**: 영상을 틀 수 없을 때(삽입 금지, 삭제된 영상, `file://`로 연 경우)는 [iTunes Search API](https://performance-partners.apple.com/search-api)의 **30초 미리듣기**로 재생합니다.
- **앨범 커버**: iTunes Search API에서 실행 중에 불러옵니다(US 스토어, JSONP).

저장소에는 음원이나 커버 이미지가 들어 있지 않습니다.

## 실행

YouTube 영상은 `http(s)` 페이지에서만 삽입되므로 로컬에서는 서버로 여세요.

```bash
node serve.mjs        # http://localhost:5178
```

빌드된 `index.html`, `basic.html`, `aero.html`은 CSS와 JS가 모두 안에 들어 있어서 그대로 GitHub Pages에 올리면 됩니다.

### GitHub Pages

저장소 Settings → Pages → Branch: `main`, 폴더 `/ (root)`로 두면 `https://<아이디>.github.io/EPIK_playlist_LP/` 에서 열립니다.

## 수정하기

`src/` 를 고친 뒤 다시 빌드합니다(Node 18 이상, 의존성 없음).

```bash
node build.mjs
```

| 파일 | 내용 |
|---|---|
| `src/songs.mjs` | 곡 목록, YouTube 영상 ID, iTunes 검색어, 기분 · 날씨 · 시간대 태그 |
| `src/shared.js` | 두 스타일이 함께 쓰는 코드: 필터, 플레이리스트, iTunes 조회, YouTube / 미리듣기 재생, 턴테이블 동작(플래터 · 톤암 · 큐 리프트), 플레이 바 · 음량 |
| `src/anatomy/figure.mjs` | Basic 스타일 턴테이블 도면(Anatomy 킷으로 그림)과 움직이는 부품 |
| `src/anatomy/style.css` | Basic 스타일 |
| `src/aero/deck.mjs` | Frutiger Aero 턴테이블 SVG |
| `src/aero/aero.js`, `src/aero/style.css` | Frutiger Aero 동작과 스타일 |
| `vendor/anatomy/` | Anatomy 아이소메트릭 킷 (MIT, 라이선스 포함) |

## 크레딧

- 음악: 에픽하이(Epik High). 영상 © 각 채널, 미리듣기와 앨범 아트 © 각 권리자(Apple iTunes를 통해 제공).
- Basic 스타일 도면은 Anatomy 킷(MIT)으로 그렸습니다. `vendor/anatomy/LICENSE` 참고.
- 개인 팬 프로젝트이며, 에픽하이 및 소속사와 관련이 없습니다.
