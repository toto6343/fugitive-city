// 난이도별 수치. 속도의 단위는 물리 스텝(1/60초)당 px이고, 플레이어는 2로 움직인다.
const LEVELS = {
  easy: {
    name: '쉬움',
    // 은신
    patrols: [0, 2], // StreetMap과 SubwayMap의 순찰 경로 중 배치할 로봇
    flares: 2, // 붙잡히는 순간 자동으로 터지는 섬광탄 수
    detectTime: 900, // 시야에 이만큼(ms) 머물러야 발각된다
    hackTime: 5000, // 단말기를 켜는 시간(ms)
    hackDecay: 0, // 단말기에서 벗어나면 진행이 줄어드는 속도 (0이면 유지)
    chaseSpeed: 1.35,
    visionRange: 125,
    fuseTime: 2500, // 배전함에 퓨즈를 끼우는 시간(ms)
    gunCharges: 4, // 지하철역에서 로봇을 멈출 수 있는 횟수
    blindTime: 2500, // 지하철역에 불이 켜질 때 로봇이 눈부셔 멈추는 시간(ms)
    // 전투
    playerHp: 8,
    healPerFacility: 2, // 시설을 부술 때 회복량
    robotHp: 3,
    robotSpeed: 0.9,
    aimTime: 950, // 조준선이 보이는 시간(ms)
    cooldown: 2300,
    shotSpeed: 2.6,
    maxAttackers: 1, // 동시에 조준할 수 있는 로봇 수
    // 버티기 전투
    holdTime: 60000, // 대피로가 열리는 시간(ms)
    holdHeal: 8, // 시작할 때 회복량
    holdSpawn: 5500, // 로봇이 나타나는 간격(ms)
    holdRobots: 3, // 동시에 있을 수 있는 로봇 수
  },
  hard: {
    name: '어려움',
    patrols: [0, 1, 2],
    flares: 0,
    detectTime: 0,
    hackTime: 4000,
    hackDecay: 0.5,
    fuseTime: 2000,
    gunCharges: 3,
    blindTime: 1800,
    chaseSpeed: 1.75,
    visionRange: 140,
    playerHp: 5,
    healPerFacility: 0,
    robotHp: 4,
    robotSpeed: 1.1,
    aimTime: 650,
    cooldown: 1500,
    shotSpeed: 3.4,
    maxAttackers: Infinity,
    holdTime: 75000,
    holdHeal: 2,
    holdSpawn: 4500,
    holdRobots: 4,
  },
};

const STORAGE_KEY = 'fugitive-city-difficulty';
let current = 'easy';
try {
  if (localStorage.getItem(STORAGE_KEY) in LEVELS) current = localStorage.getItem(STORAGE_KEY);
} catch {
  // 저장소를 못 쓰면 쉬움으로 시작한다.
}

export function getDifficulty() {
  return LEVELS[current];
}

export function toggleDifficulty() {
  current = current === 'easy' ? 'hard' : 'easy';
  try {
    localStorage.setItem(STORAGE_KEY, current);
  } catch {
    // 저장하지 못해도 이번 플레이에는 적용된다.
  }
}
