"""Daily Notepad Kivy screen with Amharic support, search, pin, and auto-save."""

from __future__ import annotations

from typing import Dict, List, Optional

from kivy.clock import Clock  # type: ignore
from kivy.metrics import dp  # type: ignore
from kivy.uix.boxlayout import BoxLayout  # type: ignore
from kivy.uix.button import Button  # type: ignore
from kivy.uix.label import Label  # type: ignore
from kivy.uix.scrollview import ScrollView  # type: ignore
from kivy.uix.textinput import TextInput  # type: ignore

from modules.i18n import tr


class NotepadView(BoxLayout):
    """Split-pane (or stacked on narrow mobile) notepad with debounced SQLite auto-save."""

    def __init__(self, app_ref, **kwargs) -> None:
        super().__init__(orientation="vertical", spacing=dp(12), padding=dp(16), **kwargs)
        self.app_ref = app_ref
        self.current_note_id: Optional[int] = None
        self._save_event = None
        self._loading_draft = False
        self.build_ui()

    def build_ui(self) -> None:
        self.clear_widgets()
        p = self.app_ref.palette
        lang = self.app_ref.lang
        font = self.app_ref.font_name

        # Top bar
        top = BoxLayout(size_hint_y=None, height=dp(44), spacing=dp(10))
        title_lbl = Label(
            text=tr(lang, "notepad_title"),
            font_name=font,
            font_size=dp(20),
            bold=True,
            color=p["text"],
            halign="left",
            valign="middle",
        )
        title_lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        top.add_widget(title_lbl)

        self.status_lbl = Label(
            text="",
            font_name=font,
            font_size=dp(12),
            color=p["text_muted"],
            size_hint_x=None,
            width=dp(110),
            halign="right",
            valign="middle",
        )
        self.status_lbl.bind(size=lambda w, s: setattr(w, "text_size", s))
        top.add_widget(self.status_lbl)

        new_btn = Button(
            text=tr(lang, "new_note"),
            font_name=font,
            font_size=dp(12),
            size_hint=(None, None),
            size=(dp(124), dp(38)),
            background_normal="",
            background_color=p["accent"],
            color=p["accent_text"],
        )
        new_btn.bind(on_release=lambda *_: self.create_note())
        top.add_widget(new_btn)
        self.add_widget(top)

        # Search box
        self.search_input = TextInput(
            hint_text=tr(lang, "search"),
            font_name=font,
            font_size=dp(13),
            multiline=False,
            size_hint_y=None,
            height=dp(40),
            background_normal="",
            background_active="",
            background_color=p["input_bg"],
            foreground_color=p["text"],
            padding=(dp(12), dp(10)),
        )
        self.search_input.bind(text=lambda *_: self.refresh_list())
        self.add_widget(self.search_input)

        # Responsive body: horizontal on PC, vertical on mobile
        is_wide = self.app_ref.is_wide_layout()
        body = BoxLayout(orientation="horizontal" if is_wide else "vertical", spacing=dp(12))

        list_scroll = ScrollView(
            do_scroll_x=False,
            size_hint=(0.35, 1) if is_wide else (1, 0.36),
        )
        self.notes_list_box = BoxLayout(
            orientation="vertical", spacing=dp(6), size_hint_y=None
        )
        self.notes_list_box.bind(minimum_height=self.notes_list_box.setter("height"))
        list_scroll.add_widget(self.notes_list_box)
        body.add_widget(list_scroll)

        editor = BoxLayout(
            orientation="vertical",
            spacing=dp(8),
            size_hint=(0.65, 1) if is_wide else (1, 0.64),
        )
        self.title_input = TextInput(
            hint_text="Title / ርዕስ",
            font_name=font,
            font_size=dp(15),
            multiline=False,
            size_hint_y=None,
            height=dp(42),
            background_normal="",
            background_active="",
            background_color=p["input_bg"],
            foreground_color=p["text"],
            padding=(dp(12), dp(10)),
        )
        self.content_input = TextInput(
            hint_text="Write in Amharic or English... (auto-saves)",
            font_name=font,
            font_size=dp(14),
            multiline=True,
            background_normal="",
            background_active="",
            background_color=p["input_bg"],
            foreground_color=p["text"],
            padding=(dp(12), dp(12)),
        )
        self.title_input.bind(text=self._on_draft_changed)
        self.content_input.bind(text=self._on_draft_changed)

        editor.add_widget(self.title_input)
        editor.add_widget(self.content_input)

        editor_actions = BoxLayout(size_hint_y=None, height=dp(38), spacing=dp(8))
        pin_btn = Button(
            text="Pin / Unpin",
            font_name=font,
            font_size=dp(12),
            background_normal="",
            background_color=p["surface_alt"],
            color=p["text"],
        )
        pin_btn.bind(on_release=lambda *_: self.toggle_pin())

        del_btn = Button(
            text=tr(lang, "delete"),
            font_name=font,
            font_size=dp(12),
            background_normal="",
            background_color=p["danger_soft"],
            color=p["danger"],
        )
        del_btn.bind(on_release=lambda *_: self.delete_current())

        editor_actions.add_widget(pin_btn)
        editor_actions.add_widget(del_btn)
        editor.add_widget(editor_actions)

        body.add_widget(editor)
        self.add_widget(body)
        self.refresh_list()

    def refresh(self) -> None:
        self.build_ui()

    def refresh_list(self) -> None:
        self.notes_list_box.clear_widgets()
        p = self.app_ref.palette
        font = self.app_ref.font_name
        notes: List[Dict] = self.app_ref.task_manager.list_notes(
            search=self.search_input.text
        )
        if not notes:
            lbl = Label(
                text="No notes yet.",
                font_name=font,
                font_size=dp(12),
                color=p["text_muted"],
                size_hint_y=None,
                height=dp(40),
            )
            self.notes_list_box.add_widget(lbl)
            return

        if self.current_note_id is None or not any(n["id"] == self.current_note_id for n in notes):
            self.select_note(notes[0])

        for note in notes:
            active = note["id"] == self.current_note_id
            pin_prefix = "* " if note.get("pinned") else ""
            btn = Button(
                text=f"{pin_prefix}{note['title']}",
                font_name=font,
                font_size=dp(13),
                size_hint_y=None,
                height=dp(42),
                halign="left",
                valign="middle",
                padding=(dp(12), 0),
                background_normal="",
                background_color=p["accent_soft"] if active else p["surface"],
                color=p["accent"] if active else p["text"],
            )
            btn.bind(size=lambda w, s: setattr(w, "text_size", (s[0] - dp(16), s[1])))
            btn.bind(on_release=lambda *_, n=note: self.select_note(n))
            self.notes_list_box.add_widget(btn)

    def select_note(self, note: Dict) -> None:
        self._loading_draft = True
        self.current_note_id = note["id"]
        self.title_input.text = note["title"]
        self.content_input.text = note["content"]
        self._loading_draft = False

    def create_note(self) -> None:
        title = "አዲስ ማስታወሻ" if self.app_ref.lang == "am" else "New Note"
        note = self.app_ref.task_manager.create_note(title=title, content="")
        self.select_note(note)
        self.refresh_list()

    def _on_draft_changed(self, *_args) -> None:
        if self._loading_draft or self.current_note_id is None:
            return
        self.status_lbl.text = tr(self.app_ref.lang, "saving")
        if self._save_event is not None:
            self._save_event.cancel()
        self._save_event = Clock.schedule_once(lambda *_: self._persist_now(), 0.5)

    def _persist_now(self) -> None:
        if self.current_note_id is None:
            return
        self.app_ref.task_manager.update_note(
            self.current_note_id,
            title=self.title_input.text,
            content=self.content_input.text,
        )
        self.status_lbl.text = tr(self.app_ref.lang, "saved")
        self.refresh_list()

    def toggle_pin(self) -> None:
        if self.current_note_id is None:
            return
        note = self.app_ref.task_manager.get_note(self.current_note_id)
        if not note:
            return
        self.app_ref.task_manager.update_note(
            self.current_note_id, pinned=not bool(note.get("pinned"))
        )
        self.refresh_list()

    def delete_current(self) -> None:
        if self.current_note_id is None:
            return
        self.app_ref.task_manager.delete_note(self.current_note_id)
        self.current_note_id = None
        self._loading_draft = True
        self.title_input.text = ""
        self.content_input.text = ""
        self._loading_draft = False
        self.refresh_list()
