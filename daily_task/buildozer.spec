[app]
# Application identity
title = DailyTask Pro
package.name = dailytaskpro
package.domain = org.dailytask

# Source location (relative to this spec file)
source.dir = .
source.include_exts = py,png,jpg,kv,atlas,ttf,wav,mp3,json,txt
source.exclude_dirs = tests,__pycache__,.pytest_cache,database,bin,.buildozer

# Versioning
version = 1.0.0

# Python dependencies included in the APK
# NOTE: pygame & pyttsx3 are desktop-only; Android uses pyjnius + native Android TextToSpeech & MediaPlayer.
requirements = python3,kivy==2.3.0,apscheduler,plyer,edge-tts,aiohttp,certifi,python-telegram-bot,httpx,anyio,cryptography,python-dotenv,pyjnius,android

# UI orientation & display
orientation = portrait,landscape
fullscreen = 0

# Android permissions required for reminders, network alerts, audio, and boot reschedule
android.permissions = INTERNET,ACCESS_NETWORK_STATE,POST_NOTIFICATIONS,VIBRATE,WAKE_LOCK,RECEIVE_BOOT_COMPLETED,SCHEDULE_EXACT_ALARM,FOREGROUND_SERVICE

# SDK / NDK targets (recommended modern stable toolchain)
android.api = 34
android.minapi = 24
android.ndk = 25b
android.archs = arm64-v8a,armeabi-v7a
android.accept_sdk_license = True

# Allow background keep-alive behavior inside Python-for-Android service if added
android.wakelock = True

# Log level while building/debugging
log_level = 2

# Buildozer environment settings
[buildozer]
log_level = 2
warn_on_root = 1
