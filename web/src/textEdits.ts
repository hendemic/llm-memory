// Unsaved edits to memory text, kept by id outside the rows so a draft survives selection
// changes, list reloads and the row moving between the list and the phone sheet.
import { computed, reactive } from "vue";
import { messageOf } from "./api";
import type { Memory } from "./types";

export interface TextEdit {
  /** The text as saved when editing started. */
  base: string;
  draft: string;
  saving: boolean;
  error: string;
}

export const EMPTY_TEXT = "The memory can't be empty.";

export function useTextEdits(persist: (id: string, content: string) => Promise<void>) {
  const edits = reactive(new Map<string, TextEdit>());

  const get = (id: string) => edits.get(id);
  const isDirty = (edit: TextEdit | undefined) => !!edit && edit.draft !== edit.base;
  const dirtyCount = computed(() => [...edits.values()].filter(isDirty).length);

  function start(memory: Memory) {
    if (!edits.has(memory.id)) edits.set(memory.id, { base: memory.content, draft: memory.content, saving: false, error: "" });
  }

  function setDraft(id: string, draft: string) {
    const edit = edits.get(id);
    if (!edit || edit.saving) return;
    edit.draft = draft;
    edit.error = "";
  }

  function discard(id: string) {
    if (!edits.get(id)?.saving) edits.delete(id);
  }

  /** Saves the draft; false when it couldn't (empty, or the server refused), keeping the draft. */
  async function save(id: string): Promise<boolean> {
    const edit = edits.get(id);
    if (!edit || edit.saving) return false;
    const text = edit.draft.trim();
    if (!text) {
      edit.error = EMPTY_TEXT;
      return false;
    }
    if (text === edit.base) {
      edits.delete(id);
      return true;
    }
    edit.saving = true;
    edit.error = "";
    try {
      await persist(id, text);
      edits.delete(id);
      return true;
    } catch (err) {
      edit.saving = false;
      edit.error = messageOf(err);
      return false;
    }
  }

  /** Drops edits for memories that no longer exist. */
  function forget(ids: Iterable<string>) {
    for (const id of ids) edits.delete(id);
  }

  return { get, isDirty, dirtyCount, start, setDraft, discard, save, forget };
}

export type TextEdits = ReturnType<typeof useTextEdits>;
