"""Modern theme tokens, responsive helpers, and Amharic font discovery for Kivy."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Dict, Tuple

ColorTuple = Tuple[float, float, float, float]


def hex_to_rgba(hex_color: str, alpha: float = 1.0) -> ColorTuple:
    """Convert a #RRGGBB hex string into a Kivy RGBA float tuple."""
    cleaned = hex_color.lstrip("#")
    if len(cleaned) != 6:
        raise ValueError(f"Expected 6-digit hex color, got: {hex_color}")
    r = int(cleaned[0:2], 16) / 255.0
    g = int(cleaned[2:4], 16) / 255.0
    b = int(cleaned[4:6], 16) / 255.0
    return (r, g, b, alpha)


LIGHT_THEME: Dict[str, ColorTuple] = {
    "bg": hex_to_rgba("#F8FAFC"),
    "surface": hex_to_rgba("#FFFFFF"),
    "surface_alt": hex_to_rgba("#F1F5F9"),
    "border": hex_to_rgba("#E2E8F0"),
    "text": hex_to_rgba("#0F172A"),
    "text_muted": hex_to_rgba("#64748B"),
    "accent": hex_to_rgba("#0F766E"),
    "accent_hover": hex_to_rgba("#115E59"),
    "accent_soft": hex_to_rgba("#CCFBF1"),
    "accent_text": hex_to_rgba("#FFFFFF"),
    "success": hex_to_rgba("#15803D"),
    "warning": hex_to_rgba("#B45309"),
    "danger": hex_to_rgba("#B91C1C"),
    "danger_soft": hex_to_rgba("#FEE2E2"),
    "nav_bg": hex_to_rgba("#FFFFFF"),
    "input_bg": hex_to_rgba("#FFFFFF"),
}

DARK_THEME: Dict[str, ColorTuple] = {
    "bg": hex_to_rgba("#0B1120"),
    "surface": hex_to_rgba("#0F172A"),
    "surface_alt": hex_to_rgba("#1E293B"),
    "border": hex_to_rgba("#334155"),
    "text": hex_to_rgba("#F1F5F9"),
    "text_muted": hex_to_rgba("#94A3B8"),
    "accent": hex_to_rgba("#14B8A6"),
    "accent_hover": hex_to_rgba("#0D9488"),
    "accent_soft": hex_to_rgba("#134E4A"),
    "accent_text": hex_to_rgba("#042F2E"),
    "success": hex_to_rgba("#4ADE80"),
    "warning": hex_to_rgba("#FBBF24"),
    "danger": hex_to_rgba("#F87171"),
    "danger_soft": hex_to_rgba("#450A0A"),
    "nav_bg": hex_to_rgba("#0F172A"),
    "input_bg": hex_to_rgba("#020617"),
}


def get_palette(mode: str) -> Dict[str, ColorTuple]:
    """Return color palette dictionary for 'dark' or 'light' mode."""
    return DARK_THEME if str(mode).lower() == "dark" else LIGHT_THEME


def get_priority_color(priority: str, palette: Dict[str, ColorTuple]) -> ColorTuple:
    level = str(priority).lower()
    if level == "high":
        return palette["danger"]
    if level == "medium":
        return palette["warning"]
    return palette["text_muted"]


BASE_DIR = Path(__file__).resolve().parent.parent

CANDIDATE_ETHIOPIC_FONTS = [
    BASE_DIR / "assets" / "fonts" / "NotoSansEthiopic-Regular.ttf",
    BASE_DIR / "assets" / "fonts" / "Nyala.ttf",
    BASE_DIR / "assets" / "fonts" / "AbyssinicaSIL-Regular.ttf",
    # Windows built-in Ethiopic fonts
    Path(os.environ.get("WINDIR", "C:\\Windows")) / "Fonts" / "nyala.ttf",
    Path(os.environ.get("WINDIR", "C:\\Windows")) / "Fonts" / "ebrima.ttf",
    # Linux system Ethiopic fonts
    Path("/usr/share/fonts/truetype/noto/NotoSansEthiopic-Regular.ttf"),
    Path("/usr/share/fonts/opentype/noto/NotoSansEthiopic-Regular.ttf"),
    Path("/usr/share/fonts/truetype/abyssinica/AbyssinicaSIL-Regular.ttf"),
    # Android system Ethiopic font
    Path("/system/fonts/NotoSansEthiopic-Regular.ttf"),
    Path("/system/fonts/DroidSansEthiopic-Regular.ttf"),
]

CANDIDATE_ETHIOPIC_BOLD_FONTS = [
    BASE_DIR / "assets" / "fonts" / "NotoSansEthiopic-Bold.ttf",
    Path(os.environ.get("WINDIR", "C:\\Windows")) / "Fonts" / "ebrimabd.ttf",
    Path("/usr/share/fonts/truetype/noto/NotoSansEthiopic-Bold.ttf"),
    Path("/system/fonts/NotoSansEthiopic-Bold.ttf"),
]


def find_amharic_font(bold: bool = False) -> str | None:
    """Locate a valid TrueType/OpenType font supporting Amharic (Ethiopic Unicode)."""
    candidates = CANDIDATE_ETHIOPIC_BOLD_FONTS if bold else CANDIDATE_ETHIOPIC_FONTS
    for candidate in candidates:
        if candidate.exists() and candidate.is_file():
            return str(candidate)
    if bold:
        # Fallback to regular Ethiopic font if bold is missing
        return find_amharic_font(bold=False)
    return None


def register_amharic_font() -> tuple[str, bool]:
    """Register the Amharic font in Kivy's LabelBase if Kivy is installed.

    Returns (font_name_to_use, found_amharic_font).
    """
    regular = find_amharic_font(bold=False)
    bold = find_amharic_font(bold=True)
    if not regular:
        return ("Roboto", False)

    try:
        from kivy.core.text import LabelBase  # type: ignore

        LabelBase.register(
            name="EthiopicSans",
            fn_regular=regular,
            fn_bold=bold or regular,
        )
        return ("EthiopicSans", True)
    except Exception:
        return ("Roboto", False)
