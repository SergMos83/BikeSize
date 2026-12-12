"""Stage 1 MVP Pillow renderer for shareable "Dream Bike" comparison cards."""

from __future__ import annotations

import io
from functools import lru_cache

from PIL import Image, ImageDraw, ImageFont

from app.modules.geometry.schemas import DisciplineEnum, DreamCardRequest

CANVAS_W, CANVAS_H = 1080, 1350  # 4:5 social post / story format
MARGIN = 60

COLOR_BG, COLOR_CARD, COLOR_STROKE = (15, 23, 42), (30, 41, 59), (51, 65, 85)
COLOR_TEXT, COLOR_MUTED, COLOR_FAINT = (226, 232, 240), (148, 163, 184), (100, 116, 139)
COLOR_BLUE, COLOR_ORANGE, COLOR_MATCH = (59, 130, 246), (249, 115, 22), (34, 197, 94)

DISCIPLINE_LABELS = {DisciplineEnum.ROAD: "ШОССЕ", DisciplineEnum.GRAVEL: "ГРАВЕЛ",
                     DisciplineEnum.MTB: "МТБ", DisciplineEnum.CITY: "ГОРОД"}

BikeTuple = tuple[str, str, int, int]  # (name, size_label, stack_mm, reach_mm)

# (popular bike, dream bike) — Stage 1 mocks, replaced by DB benchmarks later.
STAGE1_BENCHMARKS: dict[DisciplineEnum, tuple[BikeTuple, BikeTuple]] = {
    DisciplineEnum.ROAD: (
        ("Shulz Lone Ranger / Format 2222", "54", 550, 386),
        ("Pinarello Dogma F", "54", 550, 386),
    ),
    DisciplineEnum.GRAVEL: (
        ("Outleap Rudeway CRB", "M/L", 582, 381),
        ("Cervélo Áspero-5", "56", 580, 382),
    ),
    DisciplineEnum.MTB: (
        ("Format 1212", "M", 610, 450),
        ("Yeti ARC / S-Works Epic", "M", 612, 452),
    ),
    DisciplineEnum.CITY: (
        ("Giant Escape Disc", "M", 570, 404),
        ("Aspect Glider", "M", 586, 432),
    ),
}

_FONT_FILES = (
    "arial.ttf", "C:/Windows/Fonts/arial.ttf", "DejaVuSans.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
)


@lru_cache(maxsize=24)
def _font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    """Load a real TTF when available, otherwise Pillow's built-in font."""
    names = tuple(n.replace("arial", "arialbd") if bold else n for n in _FONT_FILES)
    for name in names:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # Pillow < 10.1 has no size argument
        return ImageFont.load_default()


def _tw(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.ImageFont) -> float:
    return draw.textlength(text, font=font)


def _center(draw: ImageDraw.ImageDraw, top: int, text: str, font, fill) -> None:
    x = int((CANVAS_W - _tw(draw, text, font)) / 2)
    draw.text((x, top), text, font=font, fill=fill)


def _wrap(draw: ImageDraw.ImageDraw, text: str, font, max_width: float) -> list[str]:
    lines: list[str] = []
    current = ""
    for word in text.split():
        probe = f"{current} {word}".strip()
        if not current or _tw(draw, probe, font) <= max_width:
            current = probe
        else:
            lines.append(current)
            current = word
    return lines + ([current] if current else [])


def _draw_header(draw: ImageDraw.ImageDraw, req: DreamCardRequest) -> None:
    _center(draw, 52, "ВЕЛОГАРАЖ • ГЕОМЕТРИЯ И РОСТОВКА", _font(39, bold=True), COLOR_TEXT)
    draw.rounded_rectangle((MARGIN, 122, 560, 130), radius=4, fill=COLOR_BLUE)
    draw.rounded_rectangle((576, 122, CANVAS_W - MARGIN, 130), radius=4, fill=COLOR_ORANGE)
    chip = DISCIPLINE_LABELS[req.discipline]
    font = _font(26, bold=True)
    width = _tw(draw, chip, font) + 60
    left = int((CANVAS_W - width) / 2)
    draw.rounded_rectangle((left, 160, left + width, 216), radius=28, outline=COLOR_BLUE, width=3)
    _center(draw, 173, chip, font, COLOR_BLUE)


def _draw_rider_block(draw: ImageDraw.ImageDraw, req: DreamCardRequest) -> None:
    draw.rounded_rectangle((MARGIN, 250, CANVAS_W - MARGIN, 660), radius=32, fill=COLOR_CARD)
    draw.text((MARGIN + 40, 286), "ВАШИ ПАРАМЕТРЫ", font=_font(27, bold=True), fill=COLOR_MUTED)
    rows = (
        ("Рост", f"{req.height_cm} см", "Инсим", f"{req.inseam_cm:.1f} см"),
        ("Размер рамы", req.recommended_size, "Stack / Reach",
         f"{req.target_stack_mm} / {req.target_reach_mm} мм"),
        ("Седло", f"{req.saddle_height_mm} мм", "Дисциплина",
         DISCIPLINE_LABELS[req.discipline]),
    )
    label_font, value_font = _font(24), _font(35, bold=True)
    for index, (label_a, value_a, label_b, value_b) in enumerate(rows):
        top = 346 + index * 100
        for x, label, value in ((MARGIN + 40, label_a, value_a),
                                (MARGIN + 480, label_b, value_b)):
            draw.text((x, top), label, font=label_font, fill=COLOR_MUTED)
            draw.text((x, top + 34), value, font=value_font, fill=COLOR_TEXT)


def _draw_bike_panel(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int],
                     title: str, accent: tuple[int, int, int],
                     bike: BikeTuple, req: DreamCardRequest) -> None:
    x0, y0, x1, y1 = box
    draw.rounded_rectangle(box, radius=28, fill=COLOR_CARD)
    draw.rounded_rectangle((x0 + 22, y0 + 22, x1 - 22, y1 - 22), radius=22, outline=accent, width=3)
    draw.text((x0 + 46, y0 + 48), title, font=_font(25, bold=True), fill=accent)

    name, size_label, stack_mm, reach_mm = bike
    name_font, value_font = _font(33, bold=True), _font(30, bold=True)
    top = y0 + 100
    for line in _wrap(draw, name, name_font, x1 - x0 - 92)[:2]:
        draw.text((x0 + 46, top), line, font=name_font, fill=COLOR_TEXT)
        top += 44

    for label, value in (
        ("Размер", size_label),
        ("Stack", f"{stack_mm} мм"),
        ("Reach", f"{reach_mm} мм"),
    ):
        draw.text((x0 + 46, top), label, font=_font(24), fill=COLOR_MUTED)
        draw.text((x1 - 46 - _tw(draw, value, value_font), top - 4),
                  value, font=value_font, fill=COLOR_TEXT)
        top += 48

    d_stack = stack_mm - req.target_stack_mm
    d_reach = reach_mm - req.target_reach_mm
    exact = abs(d_stack) <= 5 and abs(d_reach) <= 5
    badge = "ИДЕАЛЬНАЯ ПОСАДКА" if exact else f"ΔS {d_stack:+d} / ΔR {d_reach:+d} мм"
    color = COLOR_MATCH if exact else COLOR_ORANGE
    badge_font = _font(25, bold=True)
    badge_top = y1 - 104
    draw.rounded_rectangle((x0 + 46, badge_top, x1 - 46, badge_top + 54), radius=27, fill=color)
    badge_x = int((x0 + x1 - _tw(draw, badge, badge_font)) / 2)
    draw.text((badge_x, badge_top + 13), badge, font=badge_font, fill=COLOR_BG)


def _draw_comparison(draw: ImageDraw.ImageDraw, req: DreamCardRequest) -> None:
    popular, dream = STAGE1_BENCHMARKS[req.discipline]
    if req.popular_bike_name:
        popular = (req.popular_bike_name, popular[1], popular[2], popular[3])
    inner_left, inner_right = MARGIN, CANVAS_W - MARGIN
    mid = (inner_left + inner_right) // 2
    _draw_bike_panel(draw, (inner_left, 690, mid - 12, 1200),
                     "НАРОДНЫЙ ВЫБОР", COLOR_BLUE, popular, req)
    _draw_bike_panel(draw, (mid + 12, 690, inner_right, 1200),
                     "БАЙК МЕЧТЫ", COLOR_ORANGE, dream, req)


def _draw_footer(draw: ImageDraw.ImageDraw) -> None:
    draw.line((MARGIN, 1240, CANVAS_W - MARGIN, 1240), fill=COLOR_STROKE, width=2)
    _center(draw, 1256, "@velogarage_bot", _font(31, bold=True), COLOR_MUTED)
    _center(draw, 1300, "Геометрия и ростовка • Stage 1 MVP", _font(22), COLOR_FAINT)


def render_dream_bike_card(req: DreamCardRequest) -> bytes:
    """Render the Dream Bike card and return PNG bytes."""
    image = Image.new("RGB", (CANVAS_W, CANVAS_H), COLOR_BG)
    draw = ImageDraw.Draw(image)
    _draw_header(draw, req)
    _draw_rider_block(draw, req)
    _draw_comparison(draw, req)
    _draw_footer(draw)
    buffer = io.BytesIO()
    image.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()
