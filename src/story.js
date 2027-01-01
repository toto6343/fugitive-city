/**
 * 자막 이야기. next는 이야기가 끝난 뒤 시작할 씬이고,
 * save가 true이면 그 씬부터 이어할 수 있게 저장한다.
 * @type {Record<string, {next: string, save: boolean, music: string, rain: boolean, cuts: {image: string, text: string}[]}>}
 */
export const STORIES = {
  // 게임 시작
  intro: {
    next: 'StealthScene',
    save: true,
    music: 'stealth',
    rain: true,
    cuts: [
      { image: 'title_bg', text: '로봇 군단이 도시를 덮친 밤.\n하굣길이던 나는 혼자 남겨졌다.' },
      { image: 'ending_bg', text: '나를 구한 구조대원은 자기 장비를 입혀 주고, 돌아오지 못했다.\n무전기가 울렸다. "단말기 3개를 켜면 도로 끝 탈출구가 열린다."' },
      { image: 'stage_bg', text: '총은 쏴 본 적도 없다. 들키면 끝이다.\n나는 그저, 살아서 나가고 싶었다.' },
    ],
  },
  // 전투가 끝나고 지하철역으로 가는 이유
  subway: {
    next: 'SubwayScene',
    save: true,
    music: 'stealth',
    rain: false,
    cuts: [
      { image: 'stage_bg', text: '대피로 끝의 대피소는 비어 있었다.\n벽에는 구조대가 남긴 쪽지 한 장뿐이었다.' },
      { image: 'subway_bg', text: '"지상은 모두 봉쇄됐다. 아래 지하철역을 지나\n반대편 계단으로 올라가면 봉쇄선 밖이다."' },
      { image: 'subway_bg', text: '역은 정전이었고, 로봇의 불빛만 어둠 속을 돌아다녔다.\n개찰구를 열려면 내 손으로 전기를 살려야 한다.' },
    ],
  },
  // 뉴스를 본 주인공
  epilogue: {
    next: 'ResultScene',
    save: false,
    music: 'ending',
    rain: true,
    cuts: [
      { image: 'news_bg', text: '봉쇄선 밖 첫 번째 가게. 켜진 텔레비전 속에 내가 있었다.\n사람들은 화면 속 얼굴을 "괴한"이라고 불렀다.' },
      { image: 'ending_bg', text: '나에게 장비를 입혀 준 사람의 이름은\n뉴스가 끝날 때까지 한 번도 나오지 않았다.' },
      { image: 'title_bg', text: '나는 모자를 눌러쓰고 가게를 나왔다.\n도시는 빠져나왔다. 하지만 도망은 이제부터였다.' },
    ],
  },
};
