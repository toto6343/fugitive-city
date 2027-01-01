import Phaser from 'phaser';
import { playMusic, sfx } from '../audio.js';
import { finishRun } from '../progress.js';
import { addText, blink, onConfirm } from '../ui.js';
import { TERMINALS } from '../world/StreetMap.js';

// 엔딩: 탈출 직후의 뉴스 속보 - 주인공이 누명을 쓰는 반전 연출.
export class EndingScene extends Phaser.Scene {
  constructor() {
    super('EndingScene');
  }

  /** @param {{robots?: number, facilities?: number}} damage - 전투 구간에서 부순 수 */
  create({ robots = 0, facilities = 0 } = {}) {
    const { width, height } = this.scale;
    const record = finishRun();
    playMusic('ending');
    sfx.setRain(true);

    // 총까지 자막 위로 보이게 사진을 조금 올린다. 드러나는 맨 아래는 사진처럼 어둡게 채운다.
    this.add.rectangle(0, 0, width, height, 0x05060a).setOrigin(0);
    this.add.image(width / 2, height / 2 - 34, 'news_bg').setDisplaySize(width, height);

    this.add.rectangle(0, 0, width, 56, 0x991b1b).setOrigin(0);
    addText(this, 20, 28, '뉴스 속보', 26).setOrigin(0, 0.5);
    addText(this, width - 20, 28, '● LIVE', 18).setOrigin(1, 0.5);

    addText(this, 20, 76, 'CCTV 제공 화면', 14, '#e2e8f0').setOrigin(0, 0.5);

    this.add.rectangle(0, height - 216, width, 166, 0x0b0d14, 0.92).setOrigin(0);
    addText(this, width / 2, height - 188, '정체불명의 괴한, 도심 파괴 후 지하철역으로 도주', 32);
    addText(this, width / 2, height - 148, `피해 집계: 안드로이드 ${robots}대, 공공시설 ${facilities}곳 전소, 보안 단말기 ${TERMINALS.length}대 해킹, 지하철역 전력 설비 무단 조작`, 17, '#fca5a5');
    // 살기 위해 한 일이 모두 증거로 바뀐다: 구조대원이 입혀 준 장비, 스스로 조준한 로봇의 총
    addText(this, width / 2, height - 112, '경찰 "구조대 장비를 훔쳐 입고 군용 총기를 능숙하게 다뤄… 전문 훈련 추정"', 18, '#fde68a');
    addText(this, width / 2, height - 76, '당국 관계자 "안드로이드 오작동 신고는 접수된 바 없다"', 18, '#cbd5e1');

    blink(this, addText(this, width / 2, height - 30, '[ 스페이스바 또는 클릭 ]', 18, '#4ade80'));
    this.cameras.main.fadeIn(600);
    onConfirm(this, () => this.scene.start('StoryScene', { name: 'epilogue', nextData: { record, robots } }), 1200);
  }
}
