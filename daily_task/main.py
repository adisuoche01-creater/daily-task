"""DailyTask Pro — Modern Responsive Cross-Platform Kivy Application.

Supports Windows PC (Sidebar layout) and Android Mobile (Bottom navigation layout),
Dark/Light themes, Amharic Unicode fonts, Tasks CRUD, Calendar View, Daily Notepad,
Notification Center, Amharic Voice Alerts, Telegram Bot, and Email SMTP.
"""

from __future__ import annotations

import calendar
from datetime import datetime
from typing import Dict, Optional

from dotenv import load_dotenv  # type: ignore

load_dotenv()

from kivy.app import App  # type: ignore
from kivy.clock import Clock  # type: ignore
from kivy.core.window import Window  # type: ignore
from kivy.graphics import Color, Rectangle  # type: ignore
from kivy.metrics import dp  # type: ignore
from kivy.uix.boxlayout import BoxLayout  # type: ignore
from kivy.uix.button import Button  # type: ignore
from kivy.uix.checkbox import CheckBox  # type: ignore
from kivy.uix.gridlayout import GridLayout  # type: ignore
from kivy.uix.label import Label  # type: ignore
from kivy.uix.popup import Popup  # type: ignore
from kivy.uix.scrollview import ScrollView  # type: ignore
from kivy.uix.spinner import Spinner  # type: ignore
from kivy.uix.textinput import TextInput  # type: ignore

from dashboard import DashboardView, StyledCard
from database import Database
from email_service import EmailService
from modules.i18n import tr
from modules.theme import get_palette, get_priority_color, register_amharic_font
from notepad import NotepadView
from notification import NotificationService
from scheduler import ReminderScheduler
from settings import SettingsView
from task_manager import TaskManager
from telegram_service import TelegramService
from voice_alert import VoiceAlertService


class DailyTaskProApp(App):
    """Main responsive Kivy application controller for DailyTask Pro."""

    title = "DailyTask Pro"

    def build(self):
        self.font_name, self.has_amharic_font = register_amharic_font()
        self.db = Database()
        self.task_manager = TaskManager(self.db)
        self.voice_service = VoiceAlertService()
        self.telegram_service = TelegramService()
        self.email_service = EmailService()
        self.notification_service = NotificationService(
            on_in_app_alert=lambda title, msg: Clock.schedule_once(
                lambda *_: self.show_banner(title, msg)
            )
        )
        self.scheduler = ReminderScheduler(
            db=self.db,
            task_manager=self.task_manager,
            voice_service=self.voice_service,
            notification_service=self.notification_service,
            telegram_service=self.telegram_service,
            email_service=self.email_service,
            on_after_dispatch=lambda: Clock.schedule_once(lambda *_: self.refresh_current_view()),
        )

        settings = self.db.get_settings()
        self.theme_mode = settings.get("theme", "light")
        self.lang = settings.get("language", "am")
        self.palette = get_palette(self.theme_mode)

        self.active_tab = "dashboard"
        self.task_filter = "all"
        self.task_search = ""
        today = datetime.now()
        self.cal_year = today.year
        self.cal_month = today.month

        self._seed_demo_if_empty()

        self.root_layout = BoxLayout(orientation="vertical")
        self._apply_bg()
        Window.bind(on_resize=self._on_resize)
        self._rebuild_shell()

        self.scheduler.start(interval_seconds=15)
        return self.root_layout

    def on_stop(self) -> None:
        self.scheduler.stop()
        self.db.close()

    def _seed_demo_if_empty(self) -> None:
        if self.task_manager.list_tasks():
            return
        today = datetime.now().strftime("%Y-%m-%d")
        self.task_manager.create_task(
            title="የምሳ ሰዓት (Lunch Break)",
            description="የምሳ ሰዓት ደርሷል። እባክዎ ምሳ ይብሉ።",
            category="Health",
            priority="medium",
            due_date=today,
            due_time="12:30",
            recurrence="daily",
            voice_enabled=True,
            notify_local=True,
        )
        self.task_manager.create_task(
            title="Daily Work Plan Review",
            description="Review high priority goals and meeting schedule.",
            category="Work",
            priority="high",
            due_date=today,
            due_time="09:00",
            recurrence="daily",
            voice_enabled=True,
            notify_local=True,
        )
        self.task_manager.create_note(
            title="የሳምንቱ ግቦች (Weekly Goals)",
            content="1. Configure Telegram Chat ID in Settings.\n2. Test Amharic Voice Alert.\n3. Review daily reports.",
            pinned=True,
        )

    def is_wide_layout(self) -> bool:
        return Window.width >= dp(760)

    def _apply_bg(self) -> None:
        Window.clearcolor = self.palette["bg"]
        self.root_layout.canvas.before.clear()
        with self.root_layout.canvas.before:
            Color(*self.palette["bg"])
            self._bg_rect = Rectangle(pos=self.root_layout.pos, size=self.root_layout.size)
        self.root_layout.bind(pos=self._sync_bg, size=self._sync_bg)

    def _sync_bg(self, *_args) -> None:
        if hasattr(self, "_bg_rect"):
            self._bg_rect.pos = self.root_layout.pos
            self._bg_rect.size = self.root_layout.size

    def _on_resize(self, *_args) -> None:
        Clock.schedule_once(lambda *_: self._rebuild_shell(), 0.05)

    def apply_theme_and_language(self, theme_mode: str, lang: str) -> None:
        self.theme_mode = theme_mode
        self.lang = lang
        self.palette = get_palette(theme_mode)
        self._apply_bg()
        self._rebuild_shell()

    def _rebuild_shell(self) -> None:
        self.root_layout.clear_widgets()
        p = self.palette
        wide = self.is_wide_layout()

        # Optional inline alert banner slot
        self.banner_box = BoxLayout(size_hint_y=None, height=0)
        self.root_layout.add_widget(self.banner_box)

        shell = BoxLayout(orientation="horizontal" if wide else "vertical")

        nav_items = [
            ("dashboard", tr(self.lang, "nav_dashboard")),
            ("tasks", tr(self.lang, "nav_tasks")),
            ("calendar", tr(self.lang, "nav_calendar")),
            ("notepad", tr(self.lang, "nav_notepad")),
            ("alerts", tr(self.lang, "nav_alerts")),
            ("settings", tr(self.lang, "nav_settings")),
        ]

        if wide:
            sidebar = BoxLayout(
                orientation="vertical",
                size_hint_x=None,
                width=dp(220),
                padding=dp(14),
                spacing=dp(6),
            )
            with sidebar.canvas.before:
                Color(*p["nav_bg"])
                s_rect = Rectangle(pos=sidebar.pos, size=sidebar.size)
            sidebar.bind(
                pos=lambda w, pos: setattr(s_rect, "pos", pos),
                size=lambda w, size: setattr(s_rect, "size", size),
            )

            brand = Label(
                text=tr(self.lang, "app_name"),
                font_name=self.font_name,
                font_size=dp(18),
                bold=True,
                color=p["text"],
                size_hint_y=None,
                height=dp(44),
                halign="left",
                valign="middle",
            )
            brand.bind(size=lambda w, s: setattr(w, "text_size", s))
            sidebar.add_widget(brand)

            for tab_id, label in nav_items:
                active = self.active_tab == tab_id
                btn = Button(
                    text=label,
                    font_name=self.font_name,
                    font_size=dp(13),
                    size_hint_y=None,
                    height=dp(42),
                    halign="left",
                    valign="middle",
                    padding=(dp(12), 0),
                    background_normal="",
                    background_color=p["accent_soft"] if active else p["nav_bg"],
                    color=p["accent"] if active else p["text_muted"],
                )
                btn.bind(size=lambda w, s: setattr(w, "text_size", (s[0] - dp(16), s[1])))
                btn.bind(on_release=lambda *_, tid=tab_id: self.switch_tab(tid))
                sidebar.add_widget(btn)

            sidebar.add_widget(BoxLayout())  # spacer

            theme_btn = Button(
                text=tr(self.lang, "light_mode") if self.theme_mode == "dark" else tr(self.lang, "dark_mode"),
                font_name=self.font_name,
                font_size=dp(12),
                size_hint_y=None,
                height=dp(36),
                background_normal="",
                background_color=p["surface_alt"],
                color=p["text"],
            )
            theme_btn.bind(on_release=lambda *_: self._quick_toggle_theme())
            sidebar.add_widget(theme_btn)

            self.content_area = BoxLayout(orientation="vertical")
            shell.add_widget(sidebar)
            shell.add_widget(self.content_area)
        else:
            self.content_area = BoxLayout(orientation="vertical")
            bottom_nav = BoxLayout(
                orientation="horizontal",
                size_hint_y=None,
                height=dp(56),
                spacing=dp(2),
                padding=dp(4),
            )
            with bottom_nav.canvas.before:
                Color(*p["nav_bg"])
                b_rect = Rectangle(pos=bottom_nav.pos, size=bottom_nav.size)
            bottom_nav.bind(
                pos=lambda w, pos: setattr(b_rect, "pos", pos),
                size=lambda w, size: setattr(b_rect, "size", size),
            )
            for tab_id, label in nav_items:
                active = self.active_tab == tab_id
                btn = Button(
                    text=label[:8],
                    font_name=self.font_name,
                    font_size=dp(10),
                    background_normal="",
                    background_color=p["accent_soft"] if active else p["nav_bg"],
                    color=p["accent"] if active else p["text_muted"],
                )
                btn.bind(on_release=lambda *_, tid=tab_id: self.switch_tab(tid))
                bottom_nav.add_widget(btn)
            shell.add_widget(self.content_area)
            shell.add_widget(bottom_nav)

        self.root_layout.add_widget(shell)
        self.render_active_tab()

    def _quick_toggle_theme(self) -> None:
        next_mode = "light" if self.theme_mode == "dark" else "dark"
        self.db.update_settings(theme=next_mode)
        self.apply_theme_and_language(next_mode, self.lang)

    def switch_tab(self, tab_id: str) -> None:
        self.active_tab = tab_id
        self._rebuild_shell()

    def refresh_current_view(self) -> None:
        self.render_active_tab()

    def show_banner(self, title: str, message: str) -> None:
        self.banner_box.clear_widgets()
        self.banner_box.height = dp(44)
        p = self.palette
        lbl = Label(
            text=f"{title}: {message}",
            font_name=self.font_name,
            font_size=dp(12),
            color=p["accent_text"],
            halign="left",
            valign="middle",
            padding=(dp(12), 0),
        )
        lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        with lbl.canvas.before:
            Color(*p["accent"])
            r = Rectangle(pos=lbl.pos, size=lbl.size)
        lbl.bind(
            pos=lambda w, pos: setattr(r, "pos", pos),
            size=lambda w, size: setattr(r, "size", size),
        )
        dismiss = Button(
            text="X",
            size_hint_x=None,
            width=dp(44),
            background_normal="",
            background_color=p["accent_hover"],
            color=p["accent_text"],
        )
        dismiss.bind(on_release=lambda *_: self._hide_banner())
        self.banner_box.add_widget(lbl)
        self.banner_box.add_widget(dismiss)
        Clock.schedule_once(lambda *_: self._hide_banner(), 6.0)

    def _hide_banner(self) -> None:
        self.banner_box.clear_widgets()
        self.banner_box.height = 0

    def render_active_tab(self) -> None:
        self.content_area.clear_widgets()
        if self.active_tab == "dashboard":
            self.content_area.add_widget(
                DashboardView(
                    self,
                    on_toggle_complete=self._toggle_complete,
                    on_edit_task=self.open_task_modal,
                    on_delete_task=self._delete_task,
                    on_speak_task=self._speak_task,
                    on_new_task=lambda: self.open_task_modal(None),
                )
            )
        elif self.active_tab == "tasks":
            self.content_area.add_widget(self._build_tasks_view())
        elif self.active_tab == "calendar":
            self.content_area.add_widget(self._build_calendar_view())
        elif self.active_tab == "notepad":
            self.content_area.add_widget(NotepadView(self))
        elif self.active_tab == "alerts":
            self.content_area.add_widget(self._build_alerts_view())
        elif self.active_tab == "settings":
            self.content_area.add_widget(SettingsView(self))

    # ---------- TASKS VIEW ----------

    def _build_tasks_view(self) -> BoxLayout:
        p = self.palette
        root = BoxLayout(orientation="vertical", spacing=dp(12), padding=dp(16))

        top = BoxLayout(size_hint_y=None, height=dp(44), spacing=dp(8))
        title = Label(
            text=tr(self.lang, "nav_tasks"),
            font_name=self.font_name,
            font_size=dp(20),
            bold=True,
            color=p["text"],
            halign="left",
            valign="middle",
        )
        title.bind(size=lambda w, s: setattr(w, "text_size", s))
        top.add_widget(title)
        add_btn = Button(
            text=tr(self.lang, "add_task"),
            font_name=self.font_name,
            font_size=dp(12),
            size_hint=(None, None),
            size=(dp(128), dp(38)),
            background_normal="",
            background_color=p["accent"],
            color=p["accent_text"],
        )
        add_btn.bind(on_release=lambda *_: self.open_task_modal(None))
        top.add_widget(add_btn)
        root.add_widget(top)

        # Filter tabs
        tabs = BoxLayout(size_hint_y=None, height=dp(36), spacing=dp(6))
        for mode, key in [
            ("all", "all_tasks"),
            ("upcoming", "upcoming_tasks"),
            ("overdue", "overdue_tasks"),
            ("completed", "completed_tasks"),
        ]:
            active = self.task_filter == mode
            btn = Button(
                text=tr(self.lang, key),
                font_name=self.font_name,
                font_size=dp(11),
                background_normal="",
                background_color=p["accent"] if active else p["surface_alt"],
                color=p["accent_text"] if active else p["text"],
            )
            btn.bind(on_release=lambda *_, m=mode: self._set_task_filter(m))
            tabs.add_widget(btn)
        root.add_widget(tabs)

        # Search input
        search_in = TextInput(
            text=self.task_search,
            hint_text=tr(self.lang, "search"),
            font_name=self.font_name,
            multiline=False,
            size_hint_y=None,
            height=dp(38),
            background_normal="",
            background_active="",
            background_color=p["input_bg"],
            foreground_color=p["text"],
            padding=(dp(10), dp(9)),
        )
        search_in.bind(text=lambda _w, val: setattr(self, "task_search", val))
        search_btn = Button(
            text=tr(self.lang, "search"),
            font_name=self.font_name,
            font_size=dp(12),
            size_hint_x=None,
            width=dp(84),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        search_btn.bind(on_release=lambda *_: self.render_active_tab())
        s_row = BoxLayout(size_hint_y=None, height=dp(38), spacing=dp(6))
        s_row.add_widget(search_in)
        s_row.add_widget(search_btn)
        root.add_widget(s_row)

        scroll = ScrollView(do_scroll_x=False)
        box = BoxLayout(orientation="vertical", spacing=dp(10), size_hint_y=None, padding=(0, 0, 0, dp(24)))
        box.bind(minimum_height=box.setter("height"))

        tasks = self.task_manager.list_tasks(filter_mode=self.task_filter, search=self.task_search)
        if not tasks:
            box.add_widget(
                Label(
                    text=tr(self.lang, "no_tasks"),
                    font_name=self.font_name,
                    color=p["text_muted"],
                    size_hint_y=None,
                    height=dp(60),
                )
            )
        else:
            dash_helper = DashboardView(
                self,
                on_toggle_complete=self._toggle_complete,
                on_edit_task=self.open_task_modal,
                on_delete_task=self._delete_task,
                on_speak_task=self._speak_task,
                on_new_task=lambda: self.open_task_modal(None),
            )
            for t_obj in tasks:
                box.add_widget(dash_helper._build_task_card(t_obj, p, self.lang, self.font_name))

        scroll.add_widget(box)
        root.add_widget(scroll)
        return root

    def _set_task_filter(self, mode: str) -> None:
        self.task_filter = mode
        self.render_active_tab()

    # ---------- CALENDAR VIEW ----------

    def _build_calendar_view(self) -> BoxLayout:
        p = self.palette
        root = BoxLayout(orientation="vertical", spacing=dp(12), padding=dp(16))

        header = BoxLayout(size_hint_y=None, height=dp(42), spacing=dp(8))
        prev_b = Button(
            text=tr(self.lang, "prev_month"),
            font_name=self.font_name,
            size_hint_x=None,
            width=dp(96),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        prev_b.bind(on_release=lambda *_: self._shift_month(-1))
        next_b = Button(
            text=tr(self.lang, "next_month"),
            font_name=self.font_name,
            size_hint_x=None,
            width=dp(96),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        next_b.bind(on_release=lambda *_: self._shift_month(1))
        month_lbl = Label(
            text=f"{calendar.month_name[self.cal_month]} {self.cal_year}",
            font_name=self.font_name,
            font_size=dp(18),
            bold=True,
            color=p["text"],
        )
        header.add_widget(prev_b)
        header.add_widget(month_lbl)
        header.add_widget(next_b)
        root.add_widget(header)

        by_day = self.task_manager.get_tasks_for_month(self.cal_year, self.cal_month)
        grid = GridLayout(cols=7, spacing=dp(4), size_hint_y=None, height=dp(320))
        for wd in ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"):
            grid.add_widget(
                Label(
                    text=wd,
                    font_name=self.font_name,
                    font_size=dp(11),
                    bold=True,
                    color=p["text_muted"],
                )
            )

        for week in calendar.monthcalendar(self.cal_year, self.cal_month):
            for day in week:
                if day == 0:
                    grid.add_widget(Label(text=""))
                else:
                    date_str = f"{self.cal_year:04d}-{self.cal_month:02d}-{day:02d}"
                    day_tasks = by_day.get(date_str, [])
                    label_txt = f"{day}\n({len(day_tasks)})" if day_tasks else str(day)
                    btn = Button(
                        text=label_txt,
                        font_name=self.font_name,
                        font_size=dp(11),
                        background_normal="",
                        background_color=p["accent_soft"] if day_tasks else p["surface"],
                        color=p["accent"] if day_tasks else p["text"],
                    )
                    btn.bind(
                        on_release=lambda *_, ds=date_str: self.open_task_modal(None, default_date=ds)
                    )
                    grid.add_widget(btn)

        root.add_widget(grid)
        return root

    def _shift_month(self, delta: int) -> None:
        m = self.cal_month + delta
        y = self.cal_year
        if m < 1:
            m = 12
            y -= 1
        elif m > 12:
            m = 1
            y += 1
        self.cal_month = m
        self.cal_year = y
        self.render_active_tab()

    # ---------- NOTIFICATION CENTER ----------

    def _build_alerts_view(self) -> BoxLayout:
        p = self.palette
        root = BoxLayout(orientation="vertical", spacing=dp(12), padding=dp(16))

        top = BoxLayout(size_hint_y=None, height=dp(42), spacing=dp(8))
        title = Label(
            text=tr(self.lang, "alerts_title"),
            font_name=self.font_name,
            font_size=dp(20),
            bold=True,
            color=p["text"],
            halign="left",
            valign="middle",
        )
        title.bind(size=lambda w, s: setattr(w, "text_size", s))
        top.add_widget(title)
        clear_btn = Button(
            text=tr(self.lang, "clear_history"),
            font_name=self.font_name,
            font_size=dp(12),
            size_hint=(None, None),
            size=(dp(120), dp(36)),
            background_normal="",
            background_color=p["danger_soft"],
            color=p["danger"],
        )
        clear_btn.bind(on_release=lambda *_: self._clear_alert_logs())
        top.add_widget(clear_btn)
        root.add_widget(top)

        scroll = ScrollView(do_scroll_x=False)
        box = BoxLayout(orientation="vertical", spacing=dp(8), size_hint_y=None)
        box.bind(minimum_height=box.setter("height"))

        logs = self.db.list_notifications(limit=100)
        if not logs:
            box.add_widget(
                Label(
                    text=tr(self.lang, "no_alerts"),
                    font_name=self.font_name,
                    color=p["text_muted"],
                    size_hint_y=None,
                    height=dp(60),
                )
            )
        else:
            for item in logs:
                card = StyledCard(
                    bg_color=p["surface"],
                    border_color=p["border"],
                    orientation="vertical",
                    padding=dp(12),
                    spacing=dp(4),
                    size_hint_y=None,
                    height=dp(74),
                )
                l1 = Label(
                    text=f"[{item['channel'].upper()} · {item['status'].upper()}]  {item['task_title']}",
                    font_name=self.font_name,
                    font_size=dp(13),
                    bold=True,
                    color=p["danger"] if item["status"] == "failed" else p["text"],
                    halign="left",
                    valign="middle",
                )
                l1.bind(size=lambda w, s: setattr(w, "text_size", s))
                detail = item["error_detail"] or item["message"]
                l2 = Label(
                    text=f"{item['sent_at']}  ·  {detail}",
                    font_name=self.font_name,
                    font_size=dp(11),
                    color=p["text_muted"],
                    halign="left",
                    valign="middle",
                )
                l2.bind(size=lambda w, s: setattr(w, "text_size", s))
                card.add_widget(l1)
                card.add_widget(l2)
                box.add_widget(card)

        scroll.add_widget(box)
        root.add_widget(scroll)
        return root

    def _clear_alert_logs(self) -> None:
        self.db.clear_notifications()
        self.render_active_tab()

    # ---------- TASK MODAL & ACTIONS ----------

    def open_task_modal(
        self, editing: Optional[Dict], default_date: Optional[str] = None
    ) -> None:
        p = self.palette
        body = BoxLayout(orientation="vertical", spacing=dp(8), padding=dp(12))

        title_in = TextInput(
            text=editing["title"] if editing else "",
            hint_text="Task Title / የተግባር ርዕስ",
            font_name=self.font_name,
            multiline=False,
            size_hint_y=None,
            height=dp(40),
        )
        desc_in = TextInput(
            text=editing["description"] if editing else "",
            hint_text="Description / መግለጫ",
            font_name=self.font_name,
            multiline=False,
            size_hint_y=None,
            height=dp(40),
        )
        date_in = TextInput(
            text=editing["due_date"] if editing else (default_date or datetime.now().strftime("%Y-%m-%d")),
            hint_text="YYYY-MM-DD",
            multiline=False,
            size_hint_y=None,
            height=dp(38),
        )
        time_in = TextInput(
            text=editing["due_time"] if editing else "12:30",
            hint_text="HH:MM",
            multiline=False,
            size_hint_y=None,
            height=dp(38),
        )

        row_p = BoxLayout(size_hint_y=None, height=dp(38), spacing=dp(8))
        prio_sp = Spinner(
            text=editing["priority"] if editing else "medium",
            values=("low", "medium", "high"),
        )
        recur_sp = Spinner(
            text=(editing.get("recurrence") or "none") if editing else "none",
            values=("none", "daily", "weekly", "monthly"),
        )
        row_p.add_widget(prio_sp)
        row_p.add_widget(recur_sp)

        def _mk_chk(text: str, active: bool):
            r = BoxLayout(size_hint_y=None, height=dp(28), spacing=dp(6))
            cb = CheckBox(active=active, size_hint_x=None, width=dp(28))
            lbl = Label(text=text, font_name=self.font_name, font_size=dp(12), halign="left", valign="middle")
            lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
            r.add_widget(cb)
            r.add_widget(lbl)
            return r, cb

        r_local, cb_local = _mk_chk("Local Notification", bool(editing["notify_local"]) if editing else True)
        r_voice, cb_voice = _mk_chk("Voice Alert (TTS)", bool(editing["voice_enabled"]) if editing else True)
        r_tg, cb_tg = _mk_chk("Telegram Bot", bool(editing["notify_telegram"]) if editing else False)
        r_em, cb_em = _mk_chk("Email (SMTP)", bool(editing["notify_email"]) if editing else False)

        err_lbl = Label(text="", font_name=self.font_name, font_size=dp(11), color=p["danger"], size_hint_y=None, height=dp(22))

        btns = BoxLayout(size_hint_y=None, height=dp(42), spacing=dp(8))
        save_btn = Button(
            text=tr(self.lang, "save"),
            font_name=self.font_name,
            background_normal="",
            background_color=p["accent"],
            color=p["accent_text"],
        )
        cancel_btn = Button(
            text=tr(self.lang, "cancel"),
            font_name=self.font_name,
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        btns.add_widget(cancel_btn)
        btns.add_widget(save_btn)

        for w in (
            title_in,
            desc_in,
            date_in,
            time_in,
            row_p,
            r_local,
            r_voice,
            r_tg,
            r_em,
            err_lbl,
            btns,
        ):
            body.add_widget(w)

        popup = Popup(
            title="Edit Task" if editing else "New Task",
            content=body,
            size_hint=(0.92, None),
            height=dp(490),
        )

        def _save(*_args) -> None:
            try:
                kwargs = dict(
                    title=title_in.text,
                    description=desc_in.text,
                    due_date=date_in.text.strip(),
                    due_time=time_in.text.strip(),
                    priority=prio_sp.text,
                    recurrence=recur_sp.text,
                    notify_local=bool(cb_local.active),
                    voice_enabled=bool(cb_voice.active),
                    notify_telegram=bool(cb_tg.active),
                    notify_email=bool(cb_em.active),
                )
                if editing:
                    self.task_manager.update_task(editing["id"], **kwargs)
                else:
                    self.task_manager.create_task(**kwargs)
                popup.dismiss()
                self.render_active_tab()
            except Exception as exc:
                err_lbl.text = str(exc)

        save_btn.bind(on_release=_save)
        cancel_btn.bind(on_release=lambda *_: popup.dismiss())
        popup.open()

    def _toggle_complete(self, task_id: int) -> None:
        self.task_manager.toggle_complete(task_id)
        self.render_active_tab()

    def _delete_task(self, task_id: int) -> None:
        self.task_manager.delete_task(task_id)
        self.render_active_tab()

    def _speak_task(self, task: Dict) -> None:
        settings = self.db.get_settings()
        msg = tr(self.lang, "voice_reminder_tpl", title=task["title"], time=task["due_time"])
        self.voice_service.speak_async(
            msg,
            lang=self.lang,
            gender=settings.get("voice_gender", "female"),
            play_chime_first=bool(settings.get("sound_enabled", 1)),
            on_done=lambda res: Clock.schedule_once(
                lambda *_: self.show_banner("Voice", res[1])
            ),
        )


if __name__ == "__main__":
    DailyTaskProApp().run()
