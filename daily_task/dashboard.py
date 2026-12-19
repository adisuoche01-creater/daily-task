"""Modern responsive Kivy Dashboard screen with KPI cards, reports, and task cards."""

from __future__ import annotations

from typing import Callable, Dict, List

from kivy.graphics import Color, Line, RoundedRectangle  # type: ignore
from kivy.metrics import dp  # type: ignore
from kivy.uix.boxlayout import BoxLayout  # type: ignore
from kivy.uix.button import Button  # type: ignore
from kivy.uix.gridlayout import GridLayout  # type: ignore
from kivy.uix.label import Label  # type: ignore
from kivy.uix.scrollview import ScrollView  # type: ignore

from modules.i18n import tr
from modules.theme import ColorTuple, get_priority_color


class StyledCard(BoxLayout):
    """Flat single-elevation rounded card with subtle hairline border."""

    def __init__(self, bg_color: ColorTuple, border_color: ColorTuple, radius: int = 10, **kwargs):
        super().__init__(**kwargs)
        self._bg_color = bg_color
        self._border_color = border_color
        self._radius = dp(radius)
        with self.canvas.before:
            self._bg_instr = Color(*self._bg_color)
            self._rect = RoundedRectangle(pos=self.pos, size=self.size, radius=[self._radius])
            self._border_instr = Color(*self._border_color)
            self._line = Line(
                rounded_rectangle=(self.x, self.y, self.width, self.height, self._radius),
                width=1.0,
            )
        self.bind(pos=self._update_canvas, size=self._update_canvas)

    def _update_canvas(self, *_args) -> None:
        self._rect.pos = self.pos
        self._rect.size = self.size
        self._line.rounded_rectangle = (self.x, self.y, self.width, self.height, self._radius)


class DashboardView(BoxLayout):
    """Displays KPI summary, Daily & Weekly reports, and interactive Task Cards."""

    def __init__(
        self,
        app_ref,
        on_toggle_complete: Callable[[int], None],
        on_edit_task: Callable[[Dict], None],
        on_delete_task: Callable[[int], None],
        on_speak_task: Callable[[Dict], None],
        on_new_task: Callable[[], None],
        **kwargs,
    ) -> None:
        super().__init__(orientation="vertical", spacing=dp(14), padding=dp(16), **kwargs)
        self.app_ref = app_ref
        self.on_toggle_complete = on_toggle_complete
        self.on_edit_task = on_edit_task
        self.on_delete_task = on_delete_task
        self.on_speak_task = on_speak_task
        self.on_new_task = on_new_task

        self.scroll = ScrollView(do_scroll_x=False)
        self.container = BoxLayout(
            orientation="vertical",
            spacing=dp(16),
            size_hint_y=None,
            padding=(0, 0, 0, dp(24)),
        )
        self.container.bind(minimum_height=self.container.setter("height"))
        self.scroll.add_widget(self.container)
        self.add_widget(self.scroll)
        self.refresh()

    def refresh(self) -> None:
        self.container.clear_widgets()
        p = self.app_ref.palette
        lang = self.app_ref.lang
        font = self.app_ref.font_name
        report = self.app_ref.task_manager.get_dashboard_report()
        tasks: List[Dict] = self.app_ref.task_manager.list_tasks(filter_mode="all")

        # Header row
        header = BoxLayout(size_hint_y=None, height=dp(44), spacing=dp(10))
        title = Label(
            text=tr(lang, "nav_dashboard"),
            font_name=font,
            font_size=dp(20),
            bold=True,
            color=p["text"],
            halign="left",
            valign="middle",
        )
        title.bind(size=lambda w, s: setattr(w, "text_size", s))
        header.add_widget(title)

        add_btn = Button(
            text=tr(lang, "add_task"),
            font_name=font,
            font_size=dp(13),
            size_hint=(None, None),
            size=(dp(130), dp(40)),
            background_normal="",
            background_color=p["accent"],
            color=p["accent_text"],
        )
        add_btn.bind(on_release=lambda *_: self.on_new_task())
        header.add_widget(add_btn)
        self.container.add_widget(header)

        # KPI cards grid (responsive: 4 cols on wide, 2 cols on narrow)
        cols = 4 if self.app_ref.is_wide_layout() else 2
        kpi_grid = GridLayout(cols=cols, spacing=dp(12), size_hint_y=None)
        kpi_grid.bind(minimum_height=kpi_grid.setter("height"))
        kpis = [
            (tr(lang, "total_tasks"), str(report["total"]), p["text"]),
            (tr(lang, "completed"), str(report["completed"]), p["success"]),
            (tr(lang, "pending"), str(report["pending"]), p["warning"]),
            (tr(lang, "overdue"), str(report["overdue"]), p["danger"]),
        ]
        for label_text, value_text, val_color in kpis:
            card = StyledCard(
                bg_color=p["surface"],
                border_color=p["border"],
                orientation="vertical",
                padding=dp(14),
                spacing=dp(4),
                size_hint_y=None,
                height=dp(92),
            )
            lbl = Label(
                text=label_text,
                font_name=font,
                font_size=dp(12),
                color=p["text_muted"],
                halign="left",
                valign="middle",
            )
            lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
            val = Label(
                text=value_text,
                font_name=font,
                font_size=dp(26),
                bold=True,
                color=val_color,
                halign="left",
                valign="middle",
            )
            val.bind(size=lambda w, s: setattr(w, "text_size", s))
            card.add_widget(lbl)
            card.add_widget(val)
            kpi_grid.add_widget(card)
        self.container.add_widget(kpi_grid)

        # Daily & Weekly Reports row
        rep_cols = 2 if self.app_ref.is_wide_layout() else 1
        rep_grid = GridLayout(cols=rep_cols, spacing=dp(12), size_hint_y=None)
        rep_grid.bind(minimum_height=rep_grid.setter("height"))

        daily = report["daily"]
        weekly = report["weekly"]
        reports_data = [
            (
                f"{tr(lang, 'daily_report')} ({daily['date']})",
                f"{daily['completed']} / {daily['total']} {tr(lang, 'completed')}  ·  "
                f"{daily['pending']} {tr(lang, 'pending')}",
            ),
            (
                f"{tr(lang, 'weekly_report')} ({weekly['start']} → {weekly['end']})",
                f"{weekly['completed']} / {weekly['total']} {tr(lang, 'completed')}  ·  "
                f"{weekly['pending']} {tr(lang, 'pending')}",
            ),
        ]
        for heading, summary in reports_data:
            card = StyledCard(
                bg_color=p["surface"],
                border_color=p["border"],
                orientation="vertical",
                padding=dp(14),
                spacing=dp(6),
                size_hint_y=None,
                height=dp(84),
            )
            h_lbl = Label(
                text=heading,
                font_name=font,
                font_size=dp(13),
                bold=True,
                color=p["text"],
                halign="left",
                valign="middle",
            )
            h_lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
            s_lbl = Label(
                text=summary,
                font_name=font,
                font_size=dp(12),
                color=p["text_muted"],
                halign="left",
                valign="middle",
            )
            s_lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
            card.add_widget(h_lbl)
            card.add_widget(s_lbl)
            rep_grid.add_widget(card)
        self.container.add_widget(rep_grid)

        # Recent / Active Task Cards section
        sec_lbl = Label(
            text=tr(lang, "upcoming_tasks"),
            font_name=font,
            font_size=dp(15),
            bold=True,
            color=p["text"],
            size_hint_y=None,
            height=dp(30),
            halign="left",
            valign="middle",
        )
        sec_lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        self.container.add_widget(sec_lbl)

        if not tasks:
            empty_card = StyledCard(
                bg_color=p["surface"],
                border_color=p["border"],
                padding=dp(20),
                size_hint_y=None,
                height=dp(72),
            )
            empty_lbl = Label(
                text=tr(lang, "no_tasks"),
                font_name=font,
                font_size=dp(13),
                color=p["text_muted"],
            )
            empty_card.add_widget(empty_lbl)
            self.container.add_widget(empty_card)
            return

        for task in tasks[:6]:
            card = self._build_task_card(task, p, lang, font)
            self.container.add_widget(card)

    def _build_task_card(
        self, task: Dict, p: Dict[str, ColorTuple], lang: str, font: str
    ) -> StyledCard:
        card = StyledCard(
            bg_color=p["surface"],
            border_color=p["border"],
            orientation="vertical",
            padding=dp(14),
            spacing=dp(8),
            size_hint_y=None,
            height=dp(112),
        )
        top = BoxLayout(size_hint_y=None, height=dp(26), spacing=dp(8))
        status_tag = "[DONE]" if task["status"] == "completed" else "[OVERDUE]" if task.get("is_overdue") else ""
        title_text = f"{status_tag} {task['title']}".strip()
        title_lbl = Label(
            text=title_text,
            font_name=font,
            font_size=dp(14),
            bold=True,
            color=p["text_muted"] if task["status"] == "completed" else p["text"],
            halign="left",
            valign="middle",
        )
        title_lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        top.add_widget(title_lbl)

        prio_lbl = Label(
            text=tr(lang, f"priority_{task['priority']}"),
            font_name=font,
            font_size=dp(12),
            bold=True,
            color=get_priority_color(task["priority"], p),
            size_hint_x=None,
            width=dp(72),
            halign="right",
            valign="middle",
        )
        prio_lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        top.add_widget(prio_lbl)
        card.add_widget(top)

        meta = f"{task['due_date']} {task['due_time']}  ·  {task['category']}  ·  {tr(lang, 'recur_' + (task.get('recurrence') or 'none'))}"
        meta_lbl = Label(
            text=meta,
            font_name=font,
            font_size=dp(12),
            color=p["text_muted"],
            size_hint_y=None,
            height=dp(20),
            halign="left",
            valign="middle",
        )
        meta_lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        card.add_widget(meta_lbl)

        actions = BoxLayout(size_hint_y=None, height=dp(32), spacing=dp(8))
        btn_done = Button(
            text=tr(lang, "reopen") if task["status"] == "completed" else tr(lang, "complete"),
            font_name=font,
            font_size=dp(11),
            background_normal="",
            background_color=p["accent_soft"],
            color=p["accent"],
        )
        btn_done.bind(on_release=lambda *_, tid=task["id"]: self.on_toggle_complete(tid))

        btn_speak = Button(
            text=tr(lang, "test_voice"),
            font_name=font,
            font_size=dp(11),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        btn_speak.bind(on_release=lambda *_, t_obj=task: self.on_speak_task(t_obj))

        btn_edit = Button(
            text=tr(lang, "edit"),
            font_name=font,
            font_size=dp(11),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        btn_edit.bind(on_release=lambda *_, t_obj=task: self.on_edit_task(t_obj))

        btn_del = Button(
            text=tr(lang, "delete"),
            font_name=font,
            font_size=dp(11),
            background_normal="",
            background_color=p["danger_soft"],
            color=p["danger"],
        )
        btn_del.bind(on_release=lambda *_, tid=task["id"]: self.on_delete_task(tid))

        for b in (btn_done, btn_speak, btn_edit, btn_del):
            actions.add_widget(b)
        card.add_widget(actions)
        return card
