import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
  Volume2,
  Square,
} from 'lucide-react';
import { t } from '../i18n';
import type { LanguageCode, NoteRecord, TaskRecord } from '../types';

interface NotepadViewProps {
  lang: LanguageCode;
  notes: NoteRecord[];
  tasks: TaskRecord[];
  onCreateNote: () => Promise<NoteRecord>;
  onUpdateNote: (
    id: number,
    patch: { title?: string; content?: string; taskId?: number | null; pinned?: boolean }
  ) => Promise<void>;
  onDeleteNote: (id: number) => Promise<void>;
  onReadAloud: (text: string) => void;
  onStopSpeech: () => void;
  isSpeaking: boolean;
}

export function NotepadView({
  lang,
  notes,
  tasks,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onReadAloud,
  onStopSpeech,
  isSpeaking,
}: NotepadViewProps) {
  const [selectedId, setSelectedId] = useState<number | null>(notes[0]?.id ?? null);
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [taskId, setTaskId] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const timerRef = useRef<number | null>(null);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  useEffect(() => {
    if (!selectedId && notes.length > 0) {
      setSelectedId(notes[0].id);
    } else if (selectedId && !notes.some((n) => n.id === selectedId)) {
      setSelectedId(notes[0]?.id ?? null);
    }
  }, [notes, selectedId]);

  useEffect(() => {
    if (selectedNote) {
      setTitle(selectedNote.title);
      setContent(selectedNote.content);
      setTaskId(selectedNote.taskId);
      setSaveState('idle');
    } else {
      setTitle('');
      setContent('');
      setTaskId(null);
    }
    // Only reset draft inputs when switching note id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNote?.id]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }, [notes, search]);

  function scheduleAutoSave(nextTitle: string, nextContent: string, nextTaskId: number | null) {
    if (!selectedNote) return;
    setSaveState('saving');
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    const id = selectedNote.id;
    timerRef.current = window.setTimeout(() => {
      void onUpdateNote(id, {
        title: nextTitle.trim() || t(lang, 'untitledNote'),
        content: nextContent,
        taskId: nextTaskId,
      }).then(() => setSaveState('saved'));
    }, 450);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  async function handleNew() {
    const created = await onCreateNote();
    setSelectedId(created.id);
  }

  function handleDownloadTxt() {
    if (!selectedNote) return;
    const blob = new Blob([`${title}\n\n${content}`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'note').replace(/[^a-zA-Z0-9\u1200-\u137F_-]+/g, '-').slice(0, 48)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="grid min-h-[580px] grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
      {/* Notes list sidebar */}
      <aside className="flex flex-col border-b border-slate-200 lg:col-span-4 lg:border-b-0 lg:border-r dark:border-slate-800">
        <div className="flex items-center gap-2 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(lang, 'searchNotes')}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleNew()}
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-teal-700 p-2 text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            title={t(lang, 'newNote')}
            aria-label={t(lang, 'newNote')}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <ul className="max-h-72 flex-1 divide-y divide-slate-200 overflow-y-auto lg:max-h-[540px] dark:divide-slate-800">
          {filteredNotes.length === 0 ? (
            <li className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {t(lang, 'noNotesYet')}
            </li>
          ) : (
            filteredNotes.map((note) => {
              const active = note.id === selectedId;
              return (
                <li key={note.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(note.id)}
                    className={`w-full px-5 py-3.5 text-left transition-colors ${
                      active
                        ? 'bg-teal-50/70 dark:bg-teal-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-sm font-medium ${
                          active
                            ? 'text-teal-900 dark:text-teal-200'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {note.title}
                      </span>
                      {note.pinned && (
                        <Pin className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" />
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {note.content || '—'}
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] tabular-nums text-slate-400">
                      {new Date(note.updatedAt).toLocaleDateString()}
                      {note.taskTitle ? ` · ${note.taskTitle}` : ''}
                    </p>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </aside>

      {/* Editor pane */}
      <div className="flex flex-col lg:col-span-8">
        {!selectedNote ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">{t(lang, 'noNotesYet')}</p>
            <button
              type="button"
              onClick={() => void handleNew()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Plus className="h-4 w-4" />
              {t(lang, 'newNote')}
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <label htmlFor="note-task-link" className="shrink-0">
                  {t(lang, 'linkTask')}:
                </label>
                <select
                  id="note-task-link"
                  value={taskId ?? ''}
                  onChange={(e) => {
                    const next = e.target.value ? Number(e.target.value) : null;
                    setTaskId(next);
                    scheduleAutoSave(title, content, next);
                  }}
                  className="max-w-[200px] truncate rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="">{t(lang, 'noLinkedTask')}</option>
                  {tasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) {
                      onStopSpeech();
                    } else {
                      onReadAloud(`${title}. ${content}`);
                    }
                  }}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                  title={isSpeaking ? t(lang, 'stopSpeaking') : t(lang, 'readAloud')}
                >
                  {isSpeaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateNote(selectedNote.id, { pinned: !selectedNote.pinned })
                  }
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-teal-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-teal-400"
                  title={selectedNote.pinned ? t(lang, 'unpinNote') : t(lang, 'pinNote')}
                >
                  {selectedNote.pinned ? (
                    <PinOff className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  ) : (
                    <Pin className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  title={t(lang, 'downloadTxt')}
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteNote(selectedNote.id)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                  title={t(lang, 'delete')}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-3 p-6">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  const next = e.target.value;
                  setTitle(next);
                  scheduleAutoSave(next, content, taskId);
                }}
                placeholder={t(lang, 'noteTitlePlaceholder')}
                className="w-full bg-transparent text-xl font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              <textarea
                value={content}
                onChange={(e) => {
                  const next = e.target.value;
                  setContent(next);
                  scheduleAutoSave(title, next, taskId);
                }}
                placeholder={t(lang, 'noteContentPlaceholder')}
                className="min-h-[380px] flex-1 resize-none bg-transparent text-sm leading-7 text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-slate-300 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {wordCount} {t(lang, 'words')} · {content.length} {t(lang, 'chars')}
              </span>
              <span>
                {saveState === 'saving'
                  ? t(lang, 'saving')
                  : saveState === 'saved'
                    ? t(lang, 'saved')
                    : ''}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
