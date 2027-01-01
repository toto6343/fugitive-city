"""images/ 원본을 게임용 크기로 가공해 public/assets/ 에 저장한다.

실행: python tools/build_assets.py   (Pillow, numpy, scipy 필요)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'images'
OUT = ROOT / 'public' / 'assets'
OUT.mkdir(parents=True, exist_ok=True)


def star_mark():
    """생성기가 오른쪽 아래에 찍는 반투명 흰 별의 진하기(0~1). 단색 배경 그림에서 잰다."""
    marks = []
    for name in ['walk_N_1', 'walk_NE_1', 'walk_E_1', 'walk_SE_1', 'walk_S_1', 'robot_back']:
        green = np.array(Image.open(SRC / f'{name}.png').convert('RGB'))[-156:-84, -156:-84, 1].astype(float)
        base = np.median(green[:8])
        marks.append((green - base) / (255 - base))
    mark = np.clip(np.median(marks, axis=0), 0, 1)
    return np.where(mark < 0.012, 0, mark)[..., None]


STAR = star_mark()
# 별의 테두리: 압축 때문에 계산으로 되살린 뒤에도 가는 선이 남는 곳
_inside = STAR[..., 0] > 0.9 * np.median(STAR[STAR > 0.1])
STAR_EDGE = (STAR[..., 0] > 0) & ~_inside


def fill_from_neighbors(area, hole, sigma):
    """hole 자리를 가까운 주변 색으로 메운다."""
    weight = ndimage.gaussian_filter((~hole).astype(float), sigma)
    for c in range(3):
        blurred = ndimage.gaussian_filter(np.where(hole, 0, area[..., c]), sigma)
        area[..., c] = np.where(hole, blurred / np.maximum(weight, 1e-6), area[..., c])


def background(name):
    """1376x768 -> 화면 비율(960x540의 1.4배)로 맞춤."""
    a = np.array(Image.open(SRC / name).convert('RGB')).astype(float)
    # 별 표시를 덮기 전의 색을 거꾸로 계산해 되살린다.
    area = a[-156:-84, -156:-84]
    area[:] = np.clip((area - 255 * STAR) / (1 - STAR), 0, 255)
    # 거의 검은 그림은 작은 자국도 눈에 띄고 뭉개질 선은 없으므로 별 전체를 넉넉히 메운다.
    dark = np.median(area) < 12
    fill_from_neighbors(area, ndimage.binary_dilation(STAR[..., 0] > 0, iterations=2) if dark else STAR_EDGE, 6 if dark else 0.8)
    im = Image.fromarray(a.round().astype('uint8'))
    w = round(im.height * 16 / 9)
    left = (im.width - w) // 2
    return im.crop((left, 0, left + w, im.height))


for src, dst in [('bg_invasion_city1.png', 'title_bg'),
                 ('bg_invasion_city_clean.png', 'stage_bg'),
                 ('bg_invasion_city2.png', 'ending_bg'),
                 ('news_cctv.png', 'news_bg'),
                 ('bg_subway.png', 'subway_bg')]:
    background(src).save(OUT / f'{dst}.webp', quality=88)

def key_magenta(name):
    """분홍(#FF00FF) 배경을 투명하게 바꾸고, 외곽선에 섞인 분홍빛도 뺀다."""
    rgb = np.array(Image.open(SRC / name).convert('RGB')).astype(float)
    bg = np.median(rgb[:40].reshape(-1, 3), axis=0)
    # 분홍이 섞인 정도: 0(그림) ~ 1(배경)
    mix = np.clip((np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1] - 25) / 170, 0, 1)
    color = (rgb - mix[..., None] * bg) / np.maximum(1 - mix, 0.05)[..., None]
    # 본체와 떨어진 찌꺼기(생성기 표시 등) 제거
    lab, n = ndimage.label(mix < 0.5)
    sizes = ndimage.sum(mix < 0.5, lab, range(1, n + 1))
    body = ndimage.binary_dilation(lab == int(np.argmax(sizes)) + 1, iterations=2)
    alpha = np.where(body, 1 - mix, 0) * 255
    return Image.fromarray(np.dstack([np.clip(color, 0, 255), alpha]).round().astype('uint8'), 'RGBA')


def head_x(im):
    """머리(위쪽 150px)의 가로 중심"""
    x0, _, x1, _ = im.crop((0, 98, im.width, 248)).getchannel('A').point(lambda v: 255 * (v > 128)).getbbox()
    return (x0 + x1) / 2


def fix_blue_glove(im):
    """S 원본의 한쪽 장갑만 파랗게 칠해져 있어 갈색으로 바꾼다. 밝기는 그대로 둔다."""
    a = np.array(im)
    c = a[..., :3].astype(float)
    blue = (c[..., 2] - c[..., 0] > 60) & (c[..., 2] - c[..., 1] > 30)
    light = c[blue].mean(-1, keepdims=True)
    a[..., :3][blue] = np.clip(light * [1.15, 0.97, 0.82], 0, 255)
    return Image.fromarray(a)


def save_player(im, cx, name, width):
    # 발이 칸보다 아래로 내려온 그림은 잘리지 않게 올린다.
    bottom = max(962, im.getchannel('A').point(lambda v: 255 * (v > 128)).getbbox()[3])
    box = (cx - width * 3, bottom - 864, cx + width * 3, bottom)
    im.crop(box).resize((width, 144), Image.LANCZOS).save(OUT / f'{name}.png')


# 캐릭터: 발끝(y=962)을 기준으로 맞춘다. 왼쪽 방향은 게임에서 오른쪽 그림을 뒤집어 쓴다.
for d in ['N', 'NE', 'E', 'SE', 'S']:
    im = Image.open(SRC / '캐릭터_8방향_맞춤' / f'캐릭터_{d}.png').convert('RGBA')
    if d == 'S':
        im = fix_blue_glove(im)
    x0, _, x1, _ = im.getchannel('A').getbbox()
    cx = (x0 + x1) // 2
    save_player(im, cx, f'player_{d}', 72)
    # 걷는 그림은 서 있는 그림과 머리 위치가 같도록 맞춰 저장한다.
    walk = key_magenta(f'walk_{d}_1.png')
    save_player(walk, round(cx + head_x(walk) - head_x(im)), f'walk_{d}', 108)

def save_robot(im, name):
    # 네 그림의 몸통 위치가 같으므로 같은 칸으로 잘라야 걸을 때 흔들리지 않는다.
    im.crop((124, 90, 864, 1004)).resize((162, 200), Image.LANCZOS).save(OUT / f'{name}.png')


# 로봇: robot_back.png 원본이 걷는 자세이고, 서 있는 뒷모습은 robot_back_stand.png이다.
for src, dst in [('robot_walk', 'robot_walk'), ('robot_back_stand', 'robot_back'), ('robot_back', 'robot_back_walk')]:
    save_robot(key_magenta(f'{src}.png'), dst)

# 서 있는 앞모습: 그림에 그려져 있는 체크무늬 배경(밝은 무채색 영역)을 투명하게 바꾼다.
im = Image.open(SRC / 'robot_spritesheet.png').convert('RGBA')
a = np.array(im)
rgb = a[..., :3].astype(int)
light = (rgb.min(-1) > 185) & (rgb.max(-1) - rgb.min(-1) < 30)
lab, n = ndimage.label(light)
sizes = ndimage.sum(light, lab, range(1, n + 1))
bg = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > 250])
bg = ndimage.binary_dilation(bg, iterations=2) & (rgb.min(-1) > 90) | bg
a[..., 3] = np.where(bg, 0, 255)
# 본체와 떨어진 찌꺼기 제거
lab, n = ndimage.label(a[..., 3] > 0)
sizes = ndimage.sum(a[..., 3] > 0, lab, range(1, n + 1))
a[..., 3][lab != int(np.argmax(sizes)) + 1] = 0
save_robot(Image.fromarray(a), 'robot')

# 엄폐물: 무대 배경에 있는 바리케이드를 잘라내 재사용한다.
im = background('bg_invasion_city_clean.png').convert('RGBA')
k = im.width / 960
box = (194, 446, 245, 497)
im = im.crop(tuple(round(v * k) for v in box))
mask = Image.new('L', im.size, 0)
poly = [(197, 450), (202, 448), (239, 467), (242, 493), (237, 495), (196, 473)]
ImageDraw.Draw(mask).polygon([((x - box[0]) * k, (y - box[1]) * k) for x, y in poly], fill=255)
im.putalpha(mask)
im.save(OUT / 'barrier.png')

# 지하철역: 캐릭터를 가려야 하는 물체를 배경에서 잘라낸다. 좌표는 960x540 화면 기준이고,
# 왼쪽 위 모서리는 src/scenes/SubwayScene.js의 PROPS와 같아야 한다.
im = background('bg_subway.png').resize((960, 540), Image.LANCZOS)
for name, poly in {
    'sign': [(467, 212), (488, 206), (488, 194), (532, 178), (533, 172), (541, 172), (541, 222), (467, 263)],
    'gate1': [(609, 218), (622, 203), (646, 208), (646, 232), (628, 262), (606, 260)],
    'gate2': [(641, 238), (656, 220), (679, 224), (679, 252), (664, 281), (640, 277)],
    'gate3': [(672, 254), (686, 239), (712, 243), (712, 285), (690, 298), (671, 294)],
    'pillar1': [(729, 222), (736, 202), (750, 194), (768, 206), (774, 230), (774, 280), (766, 296), (766, 330),
                (722, 329), (734, 282), (729, 275)],
    'pillar2': [(547, 322), (553, 302), (568, 295), (586, 303), (592, 318), (592, 440), (545, 438), (545, 420), (547, 415)],
}.items():
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    prop = im.convert('RGBA')
    prop.putalpha(mask)
    prop.crop(mask.getbbox()).save(OUT / f'subway_{name}.png')
    print(name, mask.getbbox()[:2])
