"""링크를 공유할 때 보이는 미리보기 그림(public/preview.jpg, 1200x630)을 만든다. Windows의 맑은 고딕을 쓴다."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
SIZE = (1200, 630)
FONT = 'C:/Windows/Fonts/malgunbd.ttf'

image = ImageOps.fit(Image.open(ROOT / 'public/assets/title_bg.webp').convert('RGB'), SIZE, Image.LANCZOS)
image = ImageEnhance.Brightness(image).enhance(0.6)
draw = ImageDraw.Draw(image)


def text(y, content, size, color):
    draw.text((SIZE[0] / 2, y), content, font=ImageFont.truetype(FONT, size), fill=color,
              anchor='mm', stroke_width=max(2, size // 14), stroke_fill='#05060a')


text(300, '도망자', 150, '#ffffff')
text(415, 'THE FUGITIVE CITY', 36, '#67e8f9')
text(500, '로봇의 시야를 피해 도시를 탈출하세요', 36, '#fde68a')
image.save(ROOT / 'public/preview.jpg', quality=86)
