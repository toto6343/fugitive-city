# 도망자 (The Fugitive City)

로봇 군단이 침공한 도시. 한 학생이 로봇을 피해 탈출하다 무기를 손에 넣고,
탈출에 성공하지만 뉴스에는 그가 "도심을 파괴한 괴한"으로 보도된다.

## 이야기 설정

- 전투복 차림인 이유: 구조대원이 학생에게 자기 장비를 입혀 주고 돌아오지 못했다.
- 총을 쏠 수 있는 이유: 쓰러진 로봇의 총이 스스로 조준한다. 학생은 방아쇠만 당긴다.
- 지하철역으로 가는 이유: 대피소는 비어 있었고, 지상이 봉쇄되어 역 반대편 계단만이 봉쇄선 밖으로 통한다.
- 시설을 부수는 이유: 감시탑과 전광판이 학생의 위치를 퍼뜨리고 대피로를 잠갔다.
- 반전: 뉴스는 이 모든 것을 "장비 절도", "능숙한 사격", "시설 파괴", "전력 설비 무단 조작"으로 보도한다.

## 실행 방법 (로컬 개발)

```bash
npm install
npm run dev
```

## 빌드

```bash
npm run build   # dist/ 폴더에 정적 빌드 생성
npm run preview # 빌드 결과 로컬 확인
```

## GitHub Pages 배포

1. 이 저장소를 본인 GitHub 계정에 push
2. 저장소 Settings → Pages → Source를 **GitHub Actions**로 설정
3. `main` 브랜치에 push하면 `.github/workflows/deploy.yml`이 자동으로 빌드 후 배포
4. 배포 완료 후 `https://<username>.github.io/<repo-name>/` 에서 플레이 가능

## 조작

- 이동: 방향키 또는 WASD
- 발사(전투 구간): 마우스 클릭으로 조준 발사, 스페이스바는 가까운 적 자동 조준
- 난이도: 타이틀에서 좌우 방향키 또는 클릭 (기본값 쉬움)
- 소리 켜기/끄기: M
- 소리 크기: 타이틀에서 V, 게임 중에는 일시정지 화면 (배경음악과 효과음 따로)
- 출처 화면: 타이틀에서 C, 엔딩 뒤에는 자동으로 나온다. 내용은 `src/credits.js`에서 고친다.
- 일시정지: ESC 또는 P (창을 벗어나면 자동으로 멈춤)
- 시작/재시도: 스페이스바 또는 클릭
- 이어하기: 진행이 자동으로 저장되어 타이틀에서 스페이스바로 이어서 한다. N은 처음부터. 엔딩에 도달하면 저장이 지워진다.
- 섬광탄(쉬움, 2개): 붙잡히는 순간 자동으로 터져 로봇을 3.5초 멈춘다.
- 은신 목표: 로봇의 시야(부채꼴)를 피해, 노랗게 빛나는 단말기 3개를 차례로 켜고 오른쪽 위 탈출구에 도달. 단말기는 앞에 가만히 서 있으면 켜지고, 붙잡혀도 켠 단말기는 유지된다. 벽과 바리케이드 뒤에 숨을 수 있다.
- 전투 목표: 무기를 주워 로봇 6대와 시설 3곳(감시탑 2, 전광판 1)을 부순 뒤, 대피로가 열릴 때까지(쉬움 60초, 어려움 75초) 버티고 탈출. 버티는 중에 쓰러지면 그 구간부터 다시 한다. 로봇의 빨간 조준선을 피한다.
- 지하철역 목표: 어둠 속에서 퓨즈 4개를 하나씩 배전함으로 옮겨 끼우고, 불이 켜지면 열린 개찰구를 지나 계단으로 탈출. 스페이스바나 클릭으로 가까운 로봇을 잠깐 멈출 수 있다(쉬움 4발, 어려움 3발). 끼운 퓨즈는 붙잡혀도 유지된다.
- 시야 색: 파랑 = 순찰, 주황 = 들키기 직전, 노랑 = 수색, 빨강 = 추격

## 현재 구현 상태 (프로토타입 단계)

- [x] Phaser 4 + Vite 프로젝트 뼈대
- [x] GitHub Pages 자동 배포 파이프라인
- [x] 플레이어 이동
- [x] 로봇 AI 상태머신: PATROL → CHASE → ALERT
- [x] 은신 구간 (발각되면 추격, 붙잡히면 게임오버, 탈출 시 엔딩)
- [x] 도입부 자막 3컷 (ESC로 건너뛰기)
- [x] 일시정지
- [x] 엔딩: 가짜 뉴스 속보 화면 (누명 반전 연출)
- [x] 무기 획득 및 전투 구간 (로봇 ATTACK 상태, 시설 파괴)
- [x] 단말기 임무 (켤 때마다 순찰 경로 변경)
- [x] 대피로가 열릴 때까지 버티는 전투
- [x] 새 장소: 정전된 지하철역
- [x] 배경·캐릭터·로봇 이미지 연결
- [x] 벽에 가려지는 시야, 벽을 돌아가는 추격
- [x] 로봇 앞모습/뒷모습과 걷기 애니메이션
- [x] 8방향 걷기 애니메이션
- [x] 효과음 (발사, 폭발, 경보, 빗소리를 코드로 합성)
- [x] 배경음악 (은신, 전투, 엔딩)
- [x] 소리 크기 조절, 출처 화면, 전투와 지하철역 사이 이야기
- [x] 이어하기 (자동 저장)
- [x] 엔딩 뒤 주인공의 독백과 플레이 기록
- [x] 링크 미리보기, 휴대폰에서 열었을 때의 안내
- [ ] 모바일 반응형 대응

## 이미지

그림은 Google Gemini로 생성하고 Claude로 보완했다(배경 제거, 색 보정, 게임용 크기 조정).

원본이 든 `images/` 폴더는 저장소에 올리지 않는다. 게임 실행과 빌드에는 `public/assets/`만 있으면 된다.

`images/`의 원본을 바꾼 뒤 아래 명령으로 `public/assets/`의 게임용 이미지를 다시 만든다.

```bash
pip install pillow numpy scipy
python tools/build_assets.py
```

## 배경음악

| 파일 | 쓰이는 곳 | 원본 파일 이름 | 출처 |
|---|---|---|---|
| `stealth.mp3` | 타이틀, 도입부, 은신 | leberch-cyberpunk-drone-375259 | [Pixabay](https://pixabay.com/music/ambient-cyberpunk-drone-375259/) |
| `battle.mp3` | 총을 주운 뒤 전투 | turtlebeats-dark-synthwave-obilivion-echo-251687 | [Pixabay](https://pixabay.com/music/electro-dark-synthwave-obilivion-echo-251687/) |
| `ending.mp3` | 엔딩 | leberch-piano-melancholic-611634 | [Pixabay](https://pixabay.com/music/solo-piano-piano-melancholic-611634/) |

이용 조건: [Pixabay Content License](https://pixabay.com/service/license-summary/). 출처 표시는 의무가 아니며, 원본을 그대로 배포하는 것은 금지된다.

원본이 든 `music/` 폴더는 이용 조건 때문에 저장소에 올리지 않는다. 다시 가공하려면 위 페이지에서 받아 넣는다.

음악 크기는 `src/audio.js`의 `MUSIC_VOLUME`으로 조절한다. `music/`의 원본을 바꾸면
`tools/build_music.py`의 반복 지점을 새 곡에 맞게 고친 뒤 실행한다(numpy, ffmpeg 필요).

## 폴더 구조

```
images/                # 원본 그림 (저장소에는 없음)
public/assets/         # 게임이 불러오는 가공된 그림과 음악
music/                 # 원본 음악 (저장소에는 없음)
tools/build_assets.py  # 그림 원본 -> 게임용 변환
tools/build_preview.py # 링크 미리보기 그림 만들기
tools/build_music.py   # 음악 원본 -> 게임용 변환 (반복 이음매 처리)
src/
  main.js              # Phaser 게임 설정, 씬 등록
  difficulty.js        # 난이도별 수치
  audio.js             # 효과음 합성, 배경음악, 음소거
  ui.js                # 한글 텍스트, 확인 입력 등 공통 UI
  volumeControls.js    # 소리 크기 조절 줄 (소리 설정, 일시정지)
  progress.js          # 이어하기 저장, 플레이 기록
  story.js             # 자막 내용
  credits.js           # 출처 내용
  world/
    NavMap.js          # 벽, 시야, 길찾기 계산 (모든 장소 공용)
    StreetMap.js       # 거리의 지형과 배치 (은신, 전투)
    SubwayMap.js       # 지하철역의 지형과 배치
    place.js           # 배경과 벽 생성, 이동 키 (모든 장소 공용)
  entities/
    Player.js          # 플레이어 이동과 8방향 그림
    Robot.js           # 로봇 AI 상태머신 (PATROL/CHASE/ALERT)
    Terminal.js        # 단말기와 배전함
    CombatRobot.js     # 전투 구간 로봇 (CHASE/ATTACK)
    Facility.js        # 부술 수 있는 시설 (감시탑, 전광판)
  scenes/
    BootScene.js       # 이미지 로딩
    TitleScene.js      # 타이틀 화면
    StoryScene.js      # 도입부와 구간 사이의 자막
    SoundScene.js      # 소리 설정
    ResultScene.js     # 플레이 기록
    CreditsScene.js    # 출처 화면
    PauseScene.js      # 일시정지 화면
    SneakScene.js      # 숨어서 이동하는 구간의 공통 동작
    SubwayScene.js     # 지하철역 구간
    StealthScene.js    # 은신 구간
    UIScene.js         # 숨는 구간의 목표/상태 표시
    CombatScene.js     # 전투 구간
    EndingScene.js     # 엔딩 (가짜 뉴스 반전)
```
