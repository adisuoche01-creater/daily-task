# Assets Directory

## Amharic Unicode Font (`assets/fonts/`)
For guaranteed Amharic rendering on every Windows PC, Linux machine, and Android APK:
1. Download `NotoSansEthiopic-Regular.ttf` (and optionally `NotoSansEthiopic-Bold.ttf`) from Google Fonts (`Noto Sans Ethiopic`).
2. Place them inside `daily_task/assets/fonts/`.

`modules/theme.py` checks `assets/fonts/` first, then automatically falls back to system fonts (`nyala.ttf` / `ebrima.ttf` on Windows, `NotoSansEthiopic-Regular.ttf` on Android/Linux).

## Alert Sound (`assets/sounds/`)
You do not need to supply a sound file manually. On first run, `voice_alert.py` automatically synthesizes a clean `alert_chime.wav` file using Python's built-in `wave` and `math` modules. You can replace it with your own `.wav` chime if desired.
