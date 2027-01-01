// 이어하기 저장과 플레이 기록(걸린 시간, 붙잡힌 횟수).
// 구간이 시작되거나 진행이 생길 때마다 자동으로 저장하고, 엔딩에 도달하면 지운다.
const SAVE_KEY = 'fugitive-city-save';
const PLACES = { StealthScene: '거리', CombatScene: '전투', SubwayScene: '지하철역' };

let run = { time: 0, caught: 0 };
let point = null; // 마지막 저장 지점 {scene, data}

function write() {
  if (!point) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...point, run }));
  } catch {
    // 저장하지 못해도 이번 플레이는 계속할 수 있다.
  }
}

function erase() {
  point = null;
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // 저장소를 못 쓰면 지울 것도 없다.
  }
}

/** 처음부터 새로 시작한다. */
export function startRun() {
  erase();
  run = { time: 0, caught: 0 };
}

/** 이 지점부터 이어할 수 있게 저장한다. data는 씬을 시작할 때 넘길 값이다. */
export function checkpoint(scene, data) {
  point = { scene, data };
  write();
}

/** 지금까지의 기록을 저장 지점에 반영한다. */
export function saveRun() {
  write();
}

export function addPlayTime(delta) {
  run.time += delta;
}

export function addCaught() {
  run.caught += 1;
  write();
}

/** @returns {{scene: string, data: object, run: {time: number, caught: number}, place: string} | null} */
export function loadSave() {
  try {
    const save = JSON.parse(localStorage.getItem(SAVE_KEY));
    const valid = save && Object.hasOwn(PLACES, save.scene) && save.data && Number.isFinite(save.run?.time) && Number.isInteger(save.run.caught);
    return valid ? { ...save, place: PLACES[save.scene] } : null;
  } catch {
    return null;
  }
}

/** loadSave로 읽은 기록을 이어서 센다. */
export function resumeRun(save) {
  run = { ...save.run };
  point = { scene: save.scene, data: save.data };
}

/** 엔딩에 도달했다. 저장을 지우고 기록을 돌려준다. */
export function finishRun() {
  erase();
  return { ...run };
}
