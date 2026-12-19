"""Settings Kivy screen: User profile, Language, Theme, Amharic TTS, Telegram & Email SMTP."""

from __future__ import annotations

import threading

from kivy.clock import Clock  # type: ignore
from kivy.metrics import dp  # type: ignore
from kivy.uix.boxlayout import BoxLayout  # type: ignore
from kivy.uix.button import Button  # type: ignore
from kivy.uix.checkbox import CheckBox  # type: ignore
from kivy.uix.label import Label  # type: ignore
from kivy.uix.scrollview import ScrollView  # type: ignore
from kivy.uix.spinner import Spinner  # type: ignore
from kivy.uix.textinput import TextInput  # type: ignore

from modules.i18n import tr
from voice_alert import detect_tts_capabilities


class SettingsView(BoxLayout):
    """Full configuration panel with live Test Voice, Find Chat ID, Test Telegram, and Test Email."""

    def __init__(self, app_ref, **kwargs) -> None:
        super().__init__(orientation="vertical", padding=dp(16), **kwargs)
        self.app_ref = app_ref
        self.scroll = ScrollView(do_scroll_x=False)
        self.form = BoxLayout(
            orientation="vertical", spacing=dp(14), size_hint_y=None, padding=(0, 0, 0, dp(32))
        )
        self.form.bind(minimum_height=self.form.setter("height"))
        self.scroll.add_widget(self.form)
        self.add_widget(self.scroll)
        self.refresh()

    def _section_label(self, text: str) -> Label:
        p = self.app_ref.palette
        lbl = Label(
            text=text,
            font_name=self.app_ref.font_name,
            font_size=dp(15),
            bold=True,
            color=p["text"],
            size_hint_y=None,
            height=dp(30),
            halign="left",
            valign="middle",
        )
        lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        return lbl

    def _field_label(self, text: str) -> Label:
        p = self.app_ref.palette
        lbl = Label(
            text=text,
            font_name=self.app_ref.font_name,
            font_size=dp(12),
            color=p["text_muted"],
            size_hint_y=None,
            height=dp(22),
            halign="left",
            valign="middle",
        )
        lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        return lbl

    def _input(self, value: str, hint: str = "", password: bool = False) -> TextInput:
        p = self.app_ref.palette
        return TextInput(
            text=value,
            hint_text=hint,
            password=password,
            multiline=False,
            font_name=self.app_ref.font_name,
            font_size=dp(13),
            size_hint_y=None,
            height=dp(40),
            background_normal="",
            background_active="",
            background_color=p["input_bg"],
            foreground_color=p["text"],
            padding=(dp(10), dp(10)),
        )

    def _checkbox_row(self, label_text: str, active: bool) -> tuple[BoxLayout, CheckBox]:
        p = self.app_ref.palette
        row = BoxLayout(size_hint_y=None, height=dp(34), spacing=dp(8))
        cb = CheckBox(active=active, size_hint_x=None, width=dp(32))
        lbl = Label(
            text=label_text,
            font_name=self.app_ref.font_name,
            font_size=dp(13),
            color=p["text"],
            halign="left",
            valign="middle",
        )
        lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        row.add_widget(cb)
        row.add_widget(lbl)
        return row, cb

    def refresh(self) -> None:
        self.form.clear_widgets()
        p = self.app_ref.palette
        lang = self.app_ref.lang
        font = self.app_ref.font_name
        db = self.app_ref.db

        user = db.get_user()
        settings = db.get_settings()
        tg = db.get_telegram_config(include_secret=False)
        ec = db.get_email_config(include_secret=False)
        caps = detect_tts_capabilities()

        header = Label(
            text=tr(lang, "settings_title"),
            font_name=font,
            font_size=dp(20),
            bold=True,
            color=p["text"],
            size_hint_y=None,
            height=dp(36),
            halign="left",
            valign="middle",
        )
        header.bind(size=lambda w, s: setattr(w, "text_size", s))
        self.form.add_widget(header)

        # User profile
        self.form.add_widget(self._section_label("User Profile"))
        self.name_in = self._input(user.get("full_name", ""), "Full name")
        self.user_email_in = self._input(user.get("email", ""), "Email address")
        self.form.add_widget(self._field_label("Full Name"))
        self.form.add_widget(self.name_in)
        self.form.add_widget(self._field_label("Email"))
        self.form.add_widget(self.user_email_in)

        # Language & Theme
        self.form.add_widget(self._section_label(f"{tr(lang, 'language')} & {tr(lang, 'theme')}"))
        row_lt = BoxLayout(size_hint_y=None, height=dp(42), spacing=dp(10))
        self.lang_spinner = Spinner(
            text="Amharic (አማርኛ)" if settings.get("language") == "am" else "English",
            values=("Amharic (አማርኛ)", "English"),
            font_name=font,
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        self.theme_spinner = Spinner(
            text="Dark" if settings.get("theme") == "dark" else "Light",
            values=("Light", "Dark"),
            font_name=font,
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        row_lt.add_widget(self.lang_spinner)
        row_lt.add_widget(self.theme_spinner)
        self.form.add_widget(row_lt)

        # Voice TTS
        self.form.add_widget(self._section_label(tr(lang, "voice_settings")))
        caps_text = (
            f"edge-tts (Amharic Online): {'Ready' if caps['edge_tts_available'] else 'Install edge-tts'}  ·  "
            f"Android Native TTS: {'Yes' if caps['android_native_tts'] else 'PC mode'}  ·  "
            f"pyttsx3 (Offline English): {'Ready' if caps['pyttsx3_offline_english'] else 'Not installed'}"
        )
        caps_lbl = Label(
            text=caps_text,
            font_name=font,
            font_size=dp(11),
            color=p["text_muted"],
            size_hint_y=None,
            height=dp(26),
            halign="left",
            valign="middle",
        )
        caps_lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        self.form.add_widget(caps_lbl)

        r_voice, self.voice_cb = self._checkbox_row(
            "Enable Voice Alerts", bool(settings.get("voice_enabled", 1))
        )
        r_sound, self.sound_cb = self._checkbox_row(
            "Play Alert Chime Before Speech", bool(settings.get("sound_enabled", 1))
        )
        self.form.add_widget(r_voice)
        self.form.add_widget(r_sound)

        self.gender_spinner = Spinner(
            text="male" if settings.get("voice_gender") == "male" else "female",
            values=("female", "male"),
            font_name=font,
            size_hint_y=None,
            height=dp(38),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        self.form.add_widget(self._field_label("Amharic Voice (female=Mekdes, male=Ameha)"))
        self.form.add_widget(self.gender_spinner)

        btn_voice_test = Button(
            text=tr(lang, "test_voice"),
            font_name=font,
            size_hint_y=None,
            height=dp(38),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        btn_voice_test.bind(on_release=lambda *_: self._test_voice())
        self.form.add_widget(btn_voice_test)

        # Telegram
        self.form.add_widget(self._section_label(tr(lang, "telegram_settings")))
        tg_help = Label(
            text=tr(lang, "telegram_chat_id_help"),
            font_name=font,
            font_size=dp(11),
            color=p["text_muted"],
            size_hint_y=None,
            height=dp(44),
            halign="left",
            valign="top",
        )
        tg_help.bind(size=lambda w, s: setattr(w, "text_size", s))
        self.form.add_widget(tg_help)

        r_tg, self.tg_cb = self._checkbox_row("Enable Telegram Reminders", bool(tg["enabled"]))
        self.form.add_widget(r_tg)
        self.tg_token_in = self._input(
            "",
            hint="Leave blank to keep saved token" if tg["token_configured"] else "Bot Token from @BotFather",
            password=True,
        )
        self.tg_chat_in = self._input(tg["chat_id"], hint="Numeric Chat ID (e.g. 987654321)")
        self.form.add_widget(self._field_label("Telegram Bot Token (stored encrypted)"))
        self.form.add_widget(self.tg_token_in)
        self.form.add_widget(self._field_label("Telegram Chat ID"))
        self.form.add_widget(self.tg_chat_in)

        tg_btns = BoxLayout(size_hint_y=None, height=dp(40), spacing=dp(8))
        btn_find_chat = Button(
            text=tr(lang, "fetch_chat_id"),
            font_name=font,
            font_size=dp(12),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        btn_find_chat.bind(on_release=lambda *_: self._find_chat_id())
        btn_test_tg = Button(
            text=tr(lang, "test_telegram"),
            font_name=font,
            font_size=dp(12),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        btn_test_tg.bind(on_release=lambda *_: self._test_telegram())
        tg_btns.add_widget(btn_find_chat)
        tg_btns.add_widget(btn_test_tg)
        self.form.add_widget(tg_btns)

        self.tg_status_lbl = self._field_label("")
        self.form.add_widget(self.tg_status_lbl)

        # Email SMTP
        self.form.add_widget(self._section_label(tr(lang, "email_settings")))
        r_em, self.em_cb = self._checkbox_row("Enable Email Reminders", bool(ec["enabled"]))
        self.form.add_widget(r_em)
        self.smtp_host_in = self._input(ec["smtp_host"], "smtp.gmail.com")
        self.smtp_port_in = self._input(str(ec["smtp_port"]), "587")
        r_tls, self.tls_cb = self._checkbox_row("Use STARTTLS (recommended)", bool(ec["use_tls"]))
        self.smtp_sender_in = self._input(ec["sender_email"], "sender@gmail.com")
        self.smtp_pass_in = self._input(
            "",
            hint="Leave blank to keep saved password" if ec["password_configured"] else "16-char Google App Password",
            password=True,
        )
        self.smtp_recip_in = self._input(ec["recipient_email"], "recipient@example.com")

        self.form.add_widget(self._field_label("SMTP Host"))
        self.form.add_widget(self.smtp_host_in)
        self.form.add_widget(self._field_label("SMTP Port"))
        self.form.add_widget(self.smtp_port_in)
        self.form.add_widget(r_tls)
        self.form.add_widget(self._field_label("Sender Email"))
        self.form.add_widget(self.smtp_sender_in)
        self.form.add_widget(self._field_label("SMTP Password / App Password (stored encrypted)"))
        self.form.add_widget(self.smtp_pass_in)
        self.form.add_widget(self._field_label("Recipient Email"))
        self.form.add_widget(self.smtp_recip_in)

        btn_test_em = Button(
            text=tr(lang, "test_email"),
            font_name=font,
            size_hint_y=None,
            height=dp(40),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        btn_test_em.bind(on_release=lambda *_: self._test_email())
        self.form.add_widget(btn_test_em)

        self.em_status_lbl = self._field_label("")
        self.form.add_widget(self.em_status_lbl)

        # Save Button
        save_btn = Button(
            text=tr(lang, "save_settings"),
            font_name=font,
            font_size=dp(14),
            size_hint_y=None,
            height=dp(46),
            background_normal="",
            background_color=p["accent"],
            color=p["accent_text"],
        )
        save_btn.bind(on_release=lambda *_: self.save_all())
        self.form.add_widget(save_btn)

        self.save_status_lbl = self._field_label("")
        self.form.add_widget(self.save_status_lbl)

    def save_all(self) -> None:
        db = self.app_ref.db
        db.update_user(self.name_in.text, self.user_email_in.text)

        new_lang = "am" if "Amharic" in self.lang_spinner.text else "en"
        new_theme = "dark" if self.theme_spinner.text == "Dark" else "light"
        db.update_settings(
            language=new_lang,
            theme=new_theme,
            voice_enabled=1 if self.voice_cb.active else 0,
            sound_enabled=1 if self.sound_cb.active else 0,
            voice_gender=self.gender_spinner.text,
        )
        db.update_telegram_config(
            enabled=bool(self.tg_cb.active),
            chat_id=self.tg_chat_in.text,
            bot_token=self.tg_token_in.text.strip() or None,
        )
        try:
            port = int(self.smtp_port_in.text.strip() or "587")
        except ValueError:
            port = 587
        db.update_email_config(
            enabled=bool(self.em_cb.active),
            smtp_host=self.smtp_host_in.text,
            smtp_port=port,
            use_tls=bool(self.tls_cb.active),
            sender_email=self.smtp_sender_in.text,
            recipient_email=self.smtp_recip_in.text,
            smtp_password=self.smtp_pass_in.text.strip() or None,
        )
        self.app_ref.apply_theme_and_language(new_theme, new_lang)
        self.save_status_lbl.text = tr(new_lang, "settings_saved")

    def _test_voice(self) -> None:
        lang = "am" if "Amharic" in self.lang_spinner.text else "en"
        phrase = tr(lang, "lunch_sample")
        self.app_ref.voice_service.speak_async(
            phrase,
            lang=lang,
            gender=self.gender_spinner.text,
            play_chime_first=bool(self.sound_cb.active),
            on_done=lambda res: Clock.schedule_once(
                lambda *_: self.app_ref.show_banner("Voice Test", res[1])
            ),
        )

    def _find_chat_id(self) -> None:
        tg = self.app_ref.db.get_telegram_config(include_secret=True)
        token = self.tg_token_in.text.strip() or tg.get("bot_token", "")
        self.tg_status_lbl.text = "Checking bot updates..."

        def _work() -> None:
            ok, chats, msg = self.app_ref.telegram_service.find_chat_ids(token)

            def _apply(*_args) -> None:
                if ok and chats:
                    self.tg_chat_in.text = chats[0]["chat_id"]
                    self.tg_status_lbl.text = f"Found: {chats[0]['label']}"
                else:
                    self.tg_status_lbl.text = msg

            Clock.schedule_once(_apply)

        threading.Thread(target=_work, daemon=True).start()

    def _test_telegram(self) -> None:
        tg = self.app_ref.db.get_telegram_config(include_secret=True)
        token = self.tg_token_in.text.strip() or tg.get("bot_token", "")
        chat_id = self.tg_chat_in.text.strip() or tg.get("chat_id", "")
        lang = "am" if "Amharic" in self.lang_spinner.text else "en"
        self.tg_status_lbl.text = "Sending test message..."

        def _work() -> None:
            ok, msg = self.app_ref.telegram_service.test_connection(token, chat_id, lang=lang)
            self.app_ref.db.log_notification(
                task_id=None,
                task_title="Telegram Test",
                channel="telegram",
                status="sent" if ok else "failed",
                message=msg,
                error_detail=None if ok else msg,
            )
            Clock.schedule_once(lambda *_: setattr(self.tg_status_lbl, "text", msg))

        threading.Thread(target=_work, daemon=True).start()

    def _test_email(self) -> None:
        ec = self.app_ref.db.get_email_config(include_secret=True)
        password = self.smtp_pass_in.text.strip() or ec.get("smtp_password", "")
        try:
            port = int(self.smtp_port_in.text.strip() or "587")
        except ValueError:
            port = 587
        lang = "am" if "Amharic" in self.lang_spinner.text else "en"
        self.em_status_lbl.text = "Sending test email..."

        def _work() -> None:
            ok, msg = self.app_ref.email_service.test_connection(
                smtp_host=self.smtp_host_in.text,
                smtp_port=port,
                use_tls=bool(self.tls_cb.active),
                sender_email=self.smtp_sender_in.text,
                smtp_password=password,
                recipient_email=self.smtp_recip_in.text or self.smtp_sender_in.text,
                lang=lang,
            )
            self.app_ref.db.log_notification(
                task_id=None,
                task_title="Email SMTP Test",
                channel="email",
                status="sent" if ok else "failed",
                message=msg,
                error_detail=None if ok else msg,
            )
            Clock.schedule_once(lambda *_: setattr(self.em_status_lbl, "text", msg))

        threading.Thread(target=_work, daemon=True).start()
