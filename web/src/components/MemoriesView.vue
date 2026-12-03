<script setup lang="ts">
import {
  DS_MEDIA_MD_UP,
  DsButton,
  DsCallout,
  DsChip,
  DsConfirmDialog,
  DsDialog,
  DsEmptyState,
  DsPanel,
  DsPanelSection,
  DsSearchField,
  DsSelectionBar,
  DsSkeletonList,
  DsText,
  useListSelection,
  useMediaQuery,
  useToaster,
} from "@hendemic/ds";
import { LogOut, Plus } from "@lucide/vue";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { api, messageOf, type MemoryFilter } from "../api";
import { isComplete, loadView, ruleLabel, ruleParams, saveView, FIELD_LABELS, type Rule, type Sort } from "../filters";
import type { Memory, Overview } from "../types";
import { useTextEdits } from "../textEdits";
import BulkTagDialog from "./BulkTagDialog.vue";
import FilterMenu from "./FilterMenu.vue";
import MemoryDetails from "./MemoryDetails.vue";
import MemoryDialog from "./MemoryDialog.vue";
import type { SwipeAction } from "../rowSwipe";
import MemoryRow from "./MemoryRow.vue";
import MemoryText from "./MemoryText.vue";
import SortMenu from "./SortMenu.vue";
import UsagePopover from "./UsagePopover.vue";

const emit = defineEmits<{ "signed-out": [] }>();
const toaster = useToaster();
// The details rail needs desktop width; under it they open in a bottom sheet.
const mdUp = useMediaQuery(DS_MEDIA_MD_UP);

const PAGE_SIZE = 50;
// One slot for "it worked" toasts, so a run of quick edits replaces the message instead of stacking them.
const STATUS_TOAST = "memories-status";

// ── Filters ─────────────────────────────────────────────────────────────
const searchText = ref("");
const query = ref("");
// Rules and sort are remembered per browser.
const saved = loadView();
const rules = ref<Rule[]>(saved.rules);
const sort = ref<Sort>(saved.sort);
watch([rules, sort], () => saveView({ rules: rules.value, sort: sort.value }), { deep: true });

// Incomplete rules stay in the builder but don't filter, so editing one doesn't reload the list.
const appliedRules = computed(() => rules.value.filter(isComplete));
const filtersApplied = computed(() => appliedRules.value.length > 0);
const filter = computed<MemoryFilter>(() => ({ query: query.value, rules: appliedRules.value, sort: sort.value }));
const filterKey = computed(() => `${query.value}\n${ruleParams(appliedRules.value)}\n${sort.value.field}:${sort.value.dir}`);
const searching = computed(() => query.value !== "");
const filtered = computed(() => searching.value || filtersApplied.value);

// Search embeds the query on the server, so wait for a pause in typing.
let debounce: ReturnType<typeof setTimeout> | undefined;
watch(searchText, (text) => {
  clearTimeout(debounce);
  debounce = setTimeout(() => (query.value = text.trim()), text.trim() ? 350 : 0);
});

// ── Data ────────────────────────────────────────────────────────────────
const overview = ref<Overview>();
const memories = ref<Memory[]>([]);
const total = ref(0);
const loading = ref(true);
const loadingMore = ref(false);
const loadError = ref("");
let loadSeq = 0;

async function loadOverview() {
  try {
    overview.value = await api.overview();
  } catch {
    // The list's own error covers a dead server; stale counts aren't worth a second message.
  }
}

async function load() {
  const seq = ++loadSeq;
  loading.value = true;
  loadError.value = "";
  try {
    const page = searching.value ? await api.search(filter.value) : await api.list(filter.value, PAGE_SIZE, 0);
    if (seq !== loadSeq) return;
    // The selection survives a reload; rows that left the list drop out of it on their own.
    memories.value = page.memories;
    total.value = page.total;
  } catch (err) {
    if (seq !== loadSeq) return;
    loadError.value = messageOf(err);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

async function loadMore() {
  const seq = loadSeq;
  loadingMore.value = true;
  try {
    const page = await api.list(filter.value, PAGE_SIZE, memories.value.length);
    if (seq !== loadSeq) return;
    const known = new Set(memories.value.map((memory) => memory.id));
    memories.value = [...memories.value, ...page.memories.filter((memory) => !known.has(memory.id))];
    total.value = page.total;
  } catch (err) {
    toaster.show({ tone: "danger", title: "Couldn't load more", description: messageOf(err) });
  } finally {
    loadingMore.value = false;
  }
}

const refresh = () => Promise.all([load(), loadOverview()]);
watch(filterKey, load);
onMounted(refresh);

const hasMore = computed(() => !searching.value && memories.value.length < total.value);
const tagNames = computed(() => overview.value?.topics.map((topic) => topic.tag) ?? []);
const summary = computed(() => {
  const count = total.value;
  const noun = count === 1 ? "memory" : "memories";
  if (searching.value) return `${count} ${count === 1 ? "match" : "matches"} for “${query.value}”, closest first`;
  return `${count} ${filtered.value ? "matching " : ""}${noun}`;
});

function clearFilters() {
  rules.value = [];
}

function clearSearch() {
  searchText.value = "";
  query.value = "";
}

// Focus moves to the next pill's remove button, or back to the Filter button.
const filtersBar = useTemplateRef<HTMLElement>("filtersBar");
async function removeRule(index: number) {
  const rule = appliedRules.value[index];
  rules.value = rules.value.filter((r) => r.field !== rule?.field);
  await nextTick();
  const removes = filtersBar.value?.querySelectorAll<HTMLElement>(".ds-chip__remove");
  (removes?.[index] ?? removes?.[index - 1] ?? filtersBar.value?.querySelector<HTMLElement>("button"))?.focus();
}
const clearEverything = () => {
  clearSearch();
  clearFilters();
};
const clearEverythingLabel = computed(() =>
  searching.value && filtersApplied.value ? "Clear search and filters" : searching.value ? "Clear search" : "Clear filters",
);

// ── Selection ───────────────────────────────────────────────────────────
// Click selects one, Shift-click a range, Ctrl/Cmd-click toggles; a tap toggles on touch.
const results = useTemplateRef<HTMLElement>("results");
const selectingMore = ref(false);
const selection = useListSelection({
  groups: () => [{ key: "memories", items: memories.value }],
  itemKey: (memory: Memory) => memory.id,
  root: results,
  // Escape is handled below, so it can leave text fields and open popovers alone.
  clearOnEscape: false,
  // Phone: a tap picks one memory (its details open) until a long press starts a multi-selection.
  toggleOnTap: () => (mdUp.value ? undefined : selectingMore.value),
});
const selectedMemories = computed(() => memories.value.filter((memory) => selection.isSelected(memory.id)));
const single = computed(() => (selectedMemories.value.length === 1 ? selectedMemories.value[0] : undefined));
const allSelected = computed(() => memories.value.length > 0 && selection.count.value === memories.value.length);

// Desktop: a rail beside the list while anything is selected.
const railOpen = computed(() => mdUp.value && selection.count.value > 0);

// Phone: tapping a row opens its details in a sheet, and closing the sheet deselects. Holding a
// row down selects it and starts a multi-selection instead: taps then add and remove rows until
// none are left.
watch(selection.count, (count) => {
  if (count === 0) selectingMore.value = false;
});

const HOLD_MS = 450;
const HOLD_SLOP = 10;
let hold: { timer: number; x: number; y: number } | undefined;
// The release after a hold would otherwise arrive as a tap on the same row and undo it.
let swallowClick = false;
function cancelHold() {
  if (hold) window.clearTimeout(hold.timer);
  hold = undefined;
}
function onRowsPointerDown(event: PointerEvent) {
  cancelHold();
  swallowClick = false;
  if (mdUp.value || event.pointerType === "mouse" || !event.isPrimary) return;
  const id = (event.target as Element).closest<HTMLElement>("[data-ds-row-id]")?.dataset.dsRowId;
  if (!id) return;
  const timer = window.setTimeout(() => {
    hold = undefined;
    swallowClick = true;
    selectingMore.value = true;
    if (!selection.isSelected(id)) selection.toggle(id);
    navigator.vibrate?.(10);
  }, HOLD_MS);
  hold = { timer, x: event.clientX, y: event.clientY };
}
function onRowsPointerMove(event: PointerEvent) {
  if (hold && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > HOLD_SLOP) cancelHold();
}
function onRowsClickCapture(event: MouseEvent) {
  if (!swallowClick) return;
  swallowClick = false;
  event.preventDefault();
  event.stopPropagation();
}
// The browser's own long-press menu would cover the selection it just made.
function onRowsContextMenu(event: MouseEvent) {
  if (!mdUp.value && (hold || swallowClick || selectingMore.value)) event.preventDefault();
}
onBeforeUnmount(cancelHold);
const sheetOpen = computed(() => !mdUp.value && !!single.value && !selectingMore.value);
// Only a close the person asked for (×, backdrop, Escape) deselects; the sheet also shuts when
// the selection changes under it.
function onSheetOpen(open: boolean) {
  if (!open && sheetOpen.value) selection.clear();
}

/** Puts focus back on a row when the control that had it went away. */
async function refocusRow(id: string | undefined) {
  await nextTick();
  const active = document.activeElement;
  if (id && mdUp.value && (!active || active === document.body)) selection.focusRow(id);
}

function closeDetails() {
  const id = selection.anchor.value ?? selectedMemories.value[0]?.id;
  selection.clear();
  void refocusRow(id);
}

const LEAVE_ESCAPE =
  'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
function onWindowKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented || selection.count.value === 0) return;
  // Escape in a field, a popover or a dialog belongs to that; the sheet deselects as it closes.
  if (event.target instanceof Element && event.target.closest(LEAVE_ESCAPE)) return;
  closeDetails();
}

function replaceMemory(memory: Memory) {
  // Keep the search score the row was found with; the saved copy doesn't carry one.
  memories.value = memories.value.map((m) => (m.id === memory.id ? { ...memory, similarity: m.similarity } : m));
}

function onDetailsUpdated(memory: Memory) {
  replaceMemory(memory);
  void loadOverview();
}

// ── Text editing ────────────────────────────────────────────────────────
// Clicking the text of the one selected row, Enter or F2 on a row, or tapping the text in the
// phone sheet edits it in place. Drafts outlive selection changes and reloads.
const textEdits = useTextEdits(async (id, content) => {
  replaceMemory(await api.update(id, { content }));
  toaster.show({ id: STATUS_TOAST, tone: "success", title: "Memory saved" });
  void loadOverview();
});

type EditPlace = "row" | "sheet";
const focusRequest = ref<{ id: string; where: EditPlace; caret: number | null } | null>(null);
const caretFor = (id: string, where: EditPlace) =>
  focusRequest.value?.id === id && focusRequest.value.where === where ? focusRequest.value.caret : undefined;

function startEdit(memory: Memory, where: EditPlace, caret?: number) {
  textEdits.start(memory);
  focusRequest.value = { id: memory.id, where, caret: caret ?? null };
}

function onRowTextClick(memory: Memory, event: MouseEvent, caret: number | undefined) {
  if (!mdUp.value || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
  if (selection.count.value !== 1 || !selection.isSelected(memory.id)) return;
  // Dragging over the text to copy it isn't a request to edit.
  if (window.getSelection()?.isCollapsed === false) return;
  event.preventDefault();
  startEdit(memory, "row", caret);
}

// A double-click edits whichever row it lands on (the browser's word selection gives way to the caret).
function onRowTextDblClick(memory: Memory, event: MouseEvent, caret: number | undefined) {
  if (!mdUp.value || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
  window.getSelection()?.removeAllRanges();
  selection.set([memory.id]);
  startEdit(memory, "row", caret);
}

function onRowEdit(memory: Memory) {
  selection.set([memory.id]);
  selectingMore.value = false;
  startEdit(memory, mdUp.value ? "row" : "sheet");
}

async function saveText(memory: Memory) {
  if (await textEdits.save(memory.id)) void refocusRow(memory.id);
}

function discardText(memory: Memory) {
  textEdits.discard(memory.id);
  void refocusRow(memory.id);
}

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (!textEdits.dirtyCount.value) return;
  event.preventDefault();
  event.returnValue = "";
}

onMounted(() => {
  window.addEventListener("keydown", onWindowKeydown);
  window.addEventListener("beforeunload", onBeforeUnload);
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onWindowKeydown);
  window.removeEventListener("beforeunload", onBeforeUnload);
});

// ── Create ──────────────────────────────────────────────────────────────
const creating = ref(false);

function onCreated() {
  toaster.show({ id: STATUS_TOAST, tone: "success", title: "Memory added" });
  void refresh();
}

// ── Review ──────────────────────────────────────────────────────────────
// Confirms memories are still accurate without changing them.
async function markReviewed(targets: Memory[]) {
  try {
    const { affected } = await api.markReviewed(targets.map((memory) => memory.id));
    toaster.show({
      id: STATUS_TOAST,
      tone: "success",
      title: affected === 1 ? "Marked as reviewed" : `${affected} memories marked as reviewed`,
    });
    // Sorted by last reviewed, the reviewed rows move, so reload rather than patch in place.
    void load();
  } catch (err) {
    toaster.show({ tone: "danger", title: "Couldn't mark as reviewed", description: messageOf(err) });
  }
}

// ── Swipes (touch) ──────────────────────────────────────────────────────
// Left deletes (after the usual confirmation), right marks reviewed, further right toggles core.
async function toggleCore(memory: Memory) {
  try {
    replaceMemory(await api.update(memory.id, { core: !memory.core }));
    toaster.show({ id: STATUS_TOAST, tone: "success", title: memory.core ? "Removed from core" : "Made core" });
    void loadOverview();
  } catch (err) {
    toaster.show({ tone: "danger", title: "Couldn't change core", description: messageOf(err) });
  }
}

function onRowSwipe(memory: Memory, action: SwipeAction) {
  if (action === "delete") askDelete([memory]);
  else if (action === "review") void markReviewed([memory]);
  else void toggleCore(memory);
}

// ── Delete ──────────────────────────────────────────────────────────────
const deleting = ref<Memory[]>([]);
const deleteOpen = ref(false);
const deletePending = ref(false);
const deleteNoun = computed(() => (deleting.value.length === 1 ? "this memory" : `${deleting.value.length} memories`));
const PREVIEW = 3;

function askDelete(targets: Memory[]) {
  deleting.value = targets;
  deleteOpen.value = true;
}

async function confirmDelete() {
  const targets = deleting.value;
  deletePending.value = true;
  try {
    if (targets.length === 1 && targets[0]) await api.remove(targets[0].id);
    else await api.bulkDelete(targets.map((memory) => memory.id));
    deleteOpen.value = false;
    // Deselect first, so the rail bound to a deleted memory goes before the memory does.
    if (targets.some((memory) => selection.isSelected(memory.id))) selection.clear();
    textEdits.forget(targets.map((memory) => memory.id));
    toaster.show({
      id: STATUS_TOAST,
      tone: "success",
      title: targets.length === 1 ? "Memory deleted" : `${targets.length} memories deleted`,
    });
  } catch (err) {
    deleteOpen.value = false;
    toaster.show({ tone: "danger", title: "Couldn't delete", description: messageOf(err) });
  } finally {
    deletePending.value = false;
    // Reload either way: after a failure the list may no longer match the server.
    void refresh();
  }
}

// ── Bulk tags ───────────────────────────────────────────────────────────
const tagMode = ref<"add" | "remove">("add");
const tagOpen = ref(false);
const tagPending = ref(false);
const tagFailure = ref("");
const selectedTags = computed(() => [...new Set(selectedMemories.value.flatMap((memory) => memory.tags))].sort());

function openTags(mode: "add" | "remove") {
  tagMode.value = mode;
  tagFailure.value = "";
  tagOpen.value = true;
}

async function applyTags(tags: string[]) {
  const ids = selectedMemories.value.map((memory) => memory.id);
  tagPending.value = true;
  tagFailure.value = "";
  try {
    const adding = tagMode.value === "add";
    const { affected } = await api.bulkRetag(ids, adding ? tags : [], adding ? [] : tags);
    tagOpen.value = false;
    toaster.show({ id: STATUS_TOAST, tone: "success", title: `Tags updated on ${affected} ${affected === 1 ? "memory" : "memories"}` });
    void refresh();
  } catch (err) {
    tagFailure.value = messageOf(err);
  } finally {
    tagPending.value = false;
  }
}

// ── Session ─────────────────────────────────────────────────────────────
async function signOut() {
  try {
    await api.logout();
  } finally {
    emit("signed-out");
  }
}
</script>

<template>
  <main class="page memories">
    <header class="memories__header">
      <DsText variant="title" as="h1">Memories</DsText>
      <div class="memories__header-actions">
        <UsagePopover :overview="overview" @open="loadOverview" />
        <DsButton variant="ghost" size="sm" icon-only-below="md" label="Sign out" @click="signOut">
          <template #icon><LogOut :size="18" :stroke-width="1.75" /></template>
          Sign out
        </DsButton>
      </div>
    </header>

    <section class="memories__toolbar" aria-label="Filters and search">
      <div ref="filtersBar" class="memories__filters">
        <FilterMenu v-model="rules" :applied="appliedRules.length" :tag-suggestions="tagNames" @clear="clearFilters" />
        <SortMenu v-model="sort" :disabled="searching" />
        <DsChip
          v-for="(rule, index) in appliedRules"
          :key="rule.field"
          variant="removable"
          :label="ruleLabel(rule)"
          :remove-label="`Remove filter: ${FIELD_LABELS[rule.field]}`"
          @remove="removeRule(index)"
        />
        <DsButton v-if="filtersApplied" variant="ghost" size="sm" @click="clearFilters">Clear filters</DsButton>
      </div>
      <DsSearchField v-model="searchText" class="memories__search" width="18rem" placeholder="Search by meaning" label="Search memories" />
    </section>

    <div class="memories__body" :data-rail="railOpen || undefined">
      <div ref="results" class="memories__results">
        <div class="memories__head">
          <DsSelectionBar v-if="!mdUp" class="memories__selection" :count="selection.count.value" @clear="selection.clear()">
            <template #actions>
              <DsButton v-if="!allSelected" size="sm" variant="ghost" @click="selection.selectAll()">Select all</DsButton>
              <DsButton size="sm" @click="markReviewed(selectedMemories)">Mark reviewed</DsButton>
              <DsButton size="sm" @click="openTags('add')">Add tags</DsButton>
              <DsButton size="sm" :disabled="!selectedTags.length" @click="openTags('remove')">Remove tags</DsButton>
              <DsButton size="sm" variant="destructive" @click="askDelete(selectedMemories)">Delete</DsButton>
            </template>
          </DsSelectionBar>
          <div class="memories__list-head" :inert="!mdUp && selection.count.value > 0">
            <span v-if="!loadError && (!loading || memories.length)" class="memories__summary">{{ summary }}</span>
            <DsButton class="memories__new" variant="primary" size="sm" icon-only-below="md" @click="creating = true">
              <template #icon><Plus :size="18" :stroke-width="1.75" /></template>
              New memory
            </DsButton>
          </div>
        </div>

        <DsCallout v-if="loadError" tone="danger" title="Couldn't load memories">
          {{ loadError }}
          <template #actions><DsButton size="sm" @click="refresh">Try again</DsButton></template>
        </DsCallout>

        <section v-else class="memories__list" :aria-busy="loading">
          <DsSkeletonList v-if="loading && !memories.length" :rows="6" />
          <DsEmptyState
            v-else-if="!memories.length"
            :title="filtered ? 'No memories match' : 'No memories yet'"
            :description="filtered ? 'Try a different search or fewer filters.' : 'Add one with New memory, or let Claude save them as you talk.'"
          >
            <template v-if="filtered" #actions>
              <DsButton @click="clearEverything">{{ clearEverythingLabel }}</DsButton>
            </template>
          </DsEmptyState>
          <template v-else>
            <div
              class="memories__rows"
              role="grid"
              aria-multiselectable="true"
              aria-label="Memories"
              :data-hold-select="!mdUp || undefined"
              @pointerdown="onRowsPointerDown"
              @pointermove="onRowsPointerMove"
              @pointerup="cancelHold"
              @pointercancel="cancelHold"
              @click.capture="onRowsClickCapture"
              @contextmenu="onRowsContextMenu"
            >
              <MemoryRow
                v-for="memory in memories"
                :key="memory.id"
                v-bind="selection.rowAttrs(memory.id)"
                :memory="memory"
                :selected="selection.isSelected(memory.id)"
                :run-position="selection.runPosition(memory.id)"
                :edit="textEdits.get(memory.id)"
                :edit-hint="mdUp && selection.count.value === 1 && selection.isSelected(memory.id)"
                :focus-caret="caretFor(memory.id, 'row')"
                :swipeable="!selectingMore"
                @swipe="onRowSwipe(memory, $event)"
                @edit="onRowEdit(memory)"
                @text-click="(event, caret) => onRowTextClick(memory, event, caret)"
                @text-dblclick="(event, caret) => onRowTextDblClick(memory, event, caret)"
                @draft="textEdits.setDraft(memory.id, $event)"
                @save="saveText(memory)"
                @discard="discardText(memory)"
                @focused="focusRequest = null"
              />
            </div>
            <div v-if="hasMore" class="memories__more">
              <DsButton :loading="loadingMore" @click="loadMore">
                Show more ({{ total - memories.length }} left)
              </DsButton>
            </div>
          </template>
        </section>
      </div>

      <aside v-if="railOpen" class="memories__rail" aria-label="Selection">
        <DsPanel v-if="single" title="Memory details" footer-layout="fill" @close="closeDetails">
          <MemoryDetails
            :key="single.id"
            :memory="single"
            :tag-suggestions="tagNames"
            :core="overview?.core"
            @updated="onDetailsUpdated"
          />
          <template #footer>
            <DsButton @click="markReviewed([single])">Mark reviewed</DsButton>
            <DsButton variant="destructive" @click="askDelete([single])">Delete</DsButton>
          </template>
        </DsPanel>
        <DsPanel v-else :title="`${selection.count.value} memories selected`" @close="closeDetails">
          <ul class="memories__doomed">
            <li v-for="memory in selectedMemories.slice(0, PREVIEW)" :key="memory.id">{{ memory.content }}</li>
            <li v-if="selectedMemories.length > PREVIEW" class="memories__doomed-rest">
              and {{ selectedMemories.length - PREVIEW }} more
            </li>
          </ul>
          <div class="memories__bulk">
            <DsButton block @click="markReviewed(selectedMemories)">Mark reviewed</DsButton>
            <DsButton block @click="openTags('add')">Add tags</DsButton>
            <DsButton block :disabled="!selectedTags.length" @click="openTags('remove')">Remove tags</DsButton>
            <DsButton block variant="destructive" @click="askDelete(selectedMemories)">Delete</DsButton>
          </div>
          <DsText variant="secondary" as="p">
            Shift-click to select a range. Ctrl-click or Cmd-click adds or removes one memory.
          </DsText>
        </DsPanel>
      </aside>
    </div>

    <DsDialog
      v-if="!mdUp"
      :open="sheetOpen"
      layout="sheet"
      sheet-height="85dvh"
      :return-focus="false"
      title="Memory details"
      @update:open="onSheetOpen"
    >
      <template v-if="single">
        <DsPanelSection>
          <MemoryText
            :memory="single"
            :edit="textEdits.get(single.id)"
            :clamp="false"
            edit-hint
            :focus-caret="caretFor(single.id, 'sheet')"
            @text-click="(_event, caret) => single && startEdit(single, 'sheet', caret)"
            @draft="single && textEdits.setDraft(single.id, $event)"
            @save="single && saveText(single)"
            @discard="single && textEdits.discard(single.id)"
            @focused="focusRequest = null"
          />
        </DsPanelSection>
        <MemoryDetails
          :key="single.id"
          :memory="single"
          :tag-suggestions="tagNames"
          :core="overview?.core"
          @updated="onDetailsUpdated"
        />
      </template>
      <template v-if="single" #footer>
        <DsButton @click="single && markReviewed([single])">Mark reviewed</DsButton>
        <DsButton variant="destructive" @click="single && askDelete([single])">Delete</DsButton>
      </template>
    </DsDialog>

    <MemoryDialog v-model:open="creating" :tag-suggestions="tagNames" :core="overview?.core" @created="onCreated" />

    <BulkTagDialog
      v-model:open="tagOpen"
      :mode="tagMode"
      :count="selection.count.value"
      :suggestions="tagMode === 'add' ? tagNames : selectedTags"
      :pending="tagPending"
      :failure="tagFailure"
      @apply="applyTags"
    />

    <DsConfirmDialog
      v-model:open="deleteOpen"
      :title="`Delete ${deleteNoun}?`"
      description="This is permanent. Deleted memories can't be recovered."
      confirm-label="Delete"
      tone="destructive"
      :pending="deletePending"
      @confirm="confirmDelete"
    >
      <ul class="memories__doomed">
        <li v-for="memory in deleting.slice(0, PREVIEW)" :key="memory.id">{{ memory.content }}</li>
        <li v-if="deleting.length > PREVIEW" class="memories__doomed-rest">
          and {{ deleting.length - PREVIEW }} more
        </li>
      </ul>
    </DsConfirmDialog>
  </main>
</template>

<style>
.memories {
  display: grid;
  gap: var(--ds-space-4);
}

.memories__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ds-space-3);
}

.memories__header-actions {
  display: flex;
  align-items: center;
  gap: var(--ds-space-1);
}

/* Filters on the left, search on the right; on a phone the search takes its own full-width line. */
.memories__toolbar {
  display: flex;
  flex-wrap: wrap;
  /* When the pills wrap, the search stays level with the first line. */
  align-items: start;
  justify-content: space-between;
  gap: var(--ds-space-3);
}

.memories__filters {
  display: flex;
  /* Pills wrap inside this box before the search leaves the line. */
  flex: 1 1 20rem;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ds-space-2);
  min-width: 0;
}

.memories__filters > .ds-chip {
  max-width: 100%;
}

@media (width < 48rem) {
  .memories__search {
    flex-basis: 100%;
  }
}

/* List on the left, details rail on the right. The list's left edge stays put as the rail comes and goes;
   rows keep a readable measure of their own (see MemoryRow). */
.memories__body {
  --rail-width: 20rem;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: var(--ds-space-5);
}

@media (width >= 64rem) {
  .memories__body {
    --rail-width: 22rem;
  }
}

.memories__body[data-rail] {
  grid-template-columns: minmax(0, 1fr) var(--rail-width);
}

/* The rail is the DsPanel's pane (the panel draws no outer edge), so it carries the edge the DS shell
   gives its aside pane. It stays in view while the list scrolls. */
.memories__rail {
  position: sticky;
  top: var(--ds-space-4);
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 2 * var(--ds-space-4));
  overflow: hidden;
  border: 1px solid var(--ds-border);
  border-radius: var(--ds-radius-container);
  background: var(--ds-background);
}

.memories__rail > .ds-panel {
  flex: 1 1 auto;
  height: auto;
  min-height: 0;
}

.memories__bulk {
  display: grid;
  gap: var(--ds-space-2);
}

/* Holding a row selects it, so the hold mustn't also start the browser's text selection. */
.memories__rows[data-hold-select] {
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}

/* On a phone the selection bar takes the list heading's place while rows are selected, so it needs
   no band of its own. */
.memories__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.memories__head > * {
  grid-area: 1 / 1;
}

/* While rows are selected the bar stays at the top of the screen as the list scrolls under it. */
.memories__head:has(.ds-selection-bar) {
  position: sticky;
  top: 0;
  z-index: var(--ds-z-raised);
}

.memories__selection {
  z-index: 1;
  pointer-events: none;
}

.memories__selection > .ds-selection-bar {
  pointer-events: auto;
}

/* The bulk actions wrap instead of pushing the page sideways. */
.memories__selection .ds-selection-bar {
  flex-wrap: wrap;
}

.memories__selection .ds-selection-bar__actions {
  flex: 0 1 auto;
  flex-wrap: wrap;
}

.memories__list-head[inert] {
  visibility: hidden;
}

.memories__list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ds-space-3);
  min-height: var(--ds-control-height-sm);
  padding: var(--ds-space-2) var(--ds-space-3);
  border-bottom: 1px solid var(--ds-border-strong);
}

.memories__new {
  margin-left: auto;
}

.memories__summary {
  color: var(--ds-text-muted);
  font-size: var(--ds-type-secondary-size);
}

/* Rows sit flush under the heading; selected ones round off inside it. */
.memories__rows {
  display: flex;
  flex-direction: column;
  padding-top: var(--ds-space-1);
}

.memories__more {
  display: flex;
  justify-content: center;
  padding-top: var(--ds-space-4);
}

.memories__doomed {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: var(--ds-space-2);
}

.memories__doomed li {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  padding-inline-start: var(--ds-space-3);
  border-inline-start: 2px solid var(--ds-border-strong);
  color: var(--ds-text-muted);
  font-size: var(--ds-type-secondary-size);
}

.memories__doomed .memories__doomed-rest {
  border-inline-start-color: transparent;
}
</style>
