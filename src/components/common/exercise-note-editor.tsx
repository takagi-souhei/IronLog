"use client";

import { useEffect, useState } from "react";
import { exerciseNoteRepository, STORAGE_KEYS } from "@/repositories";

const NOTE_CHANGE_EVENT = "ironlog:exercise-note-changed";
const NOTE_CHARACTER_LIMIT = 300;

export function ExerciseNoteEditor({ exerciseId }: { exerciseId: string }) {
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;

    async function loadNote() {
      const record = await exerciseNoteRepository.getById(exerciseId);
      if (!active) return;
      const text = record?.text ?? "";
      setNote(text);
      if (!isEditing) setDraft(text);
      setIsLoading(false);
    }

    function handleStorageChange(event: StorageEvent) {
      if (event.key === STORAGE_KEYS.exerciseNotes) {
        void loadNote().catch(() => {
          if (active) setError("メモを読み込めませんでした。");
        });
      }
    }

    function handleNoteChange(event: Event) {
      if ((event as CustomEvent<string>).detail === exerciseId) {
        void loadNote().catch(() => {
          if (active) setError("メモを読み込めませんでした。");
        });
      }
    }

    void loadNote().catch(() => {
      if (active) {
        setError("メモを読み込めませんでした。");
        setIsLoading(false);
      }
    });
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(NOTE_CHANGE_EVENT, handleNoteChange);

    return () => {
      active = false;
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(NOTE_CHANGE_EVENT, handleNoteChange);
    };
  }, [exerciseId, isEditing]);

  async function saveNote() {
    if (Array.from(draft).length > NOTE_CHARACTER_LIMIT) {
      setError("メモは300文字以内で入力してください。");
      return;
    }

    setIsSaving(true);
    setError(undefined);
    try {
      if (draft.length === 0) {
        await exerciseNoteRepository.delete(exerciseId);
      } else {
        await exerciseNoteRepository.save({ id: exerciseId, text: draft });
      }
      setNote(draft);
      setIsEditing(false);
      window.dispatchEvent(
        new CustomEvent(NOTE_CHANGE_EVENT, { detail: exerciseId }),
      );
    } catch {
      setError("メモを保存できませんでした。");
    } finally {
      setIsSaving(false);
    }
  }

  function updateDraft(value: string) {
    setDraft(Array.from(value).slice(0, NOTE_CHARACTER_LIMIT).join(""));
    setError(undefined);
  }

  return (
    <section className="exercise-note-editor" aria-label="種目メモ">
      <div className="exercise-note-heading">
        <span>種目メモ</span>
        {!isEditing && (
          <span className="exercise-note-action-hint">
            {isLoading ? "読み込み中" : "クリックして編集"}
          </span>
        )}
      </div>
      {isEditing ? (
        <>
          <textarea
            className="exercise-note-input"
            aria-label="種目メモ入力"
            maxLength={NOTE_CHARACTER_LIMIT * 2}
            value={draft}
            onChange={(event) => updateDraft(event.currentTarget.value)}
            autoFocus
          />
          <div className="exercise-note-controls">
            <span>{Array.from(draft).length}/300</span>
            <div>
              <button
                type="button"
                onClick={() => {
                  setDraft(note);
                  setError(undefined);
                  setIsEditing(false);
                }}
                disabled={isSaving}
              >
                キャンセル
              </button>
              <button type="button" onClick={saveNote} disabled={isSaving}>
                {isSaving ? "保存中" : "保存"}
              </button>
            </div>
          </div>
        </>
      ) : (
        <button
          className={`exercise-note-display${note ? "" : " is-empty"}`}
          type="button"
          aria-label="種目メモを編集"
          onClick={() => {
            setDraft(note);
            setError(undefined);
            setIsEditing(true);
          }}
          disabled={isLoading}
        >
          {note || "メモを追加"}
        </button>
      )}
      {error && <p className="exercise-note-error" role="alert">{error}</p>}
    </section>
  );
}