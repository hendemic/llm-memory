<script setup lang="ts">
import {
  DsButton,
  DsCallout,
  DsCheckbox,
  DsChip,
  DsConfirmDialog,
  DsEmptyState,
  DsSearchField,
  DsSelectionBar,
  DsSkeletonList,
  DsText,
  useToaster,
} from "@hendemic/ds";
import { LogOut, Plus } from "@lucide/vue";
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import { api, messageOf, type MemoryFilter } from "../api";
import { isComplete, loadView, ruleLabel, ruleParams, saveView, FIELD_LABELS, type Rule, type Sort } from "../filters";
import type { Memory, Overview } from "../types";
import BulkTagDialog from "./BulkTagDialog.vue";
import FilterMenu from "./FilterMenu.vue";
import MemoryDialog from "./MemoryDialog.vue";
import MemoryRow from "./MemoryRow.vue";
import SortMenu from "./SortMenu.vue";
import UsagePopover from "./UsagePopover.vue";

const emit = defineEmits<{ "signed-out": [] }>();
const toaster = useToaster();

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
    memories.value = page.memories;
    total.value = page.total;
    selected.value = new Set();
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
const selected = ref(new Set<string>());
const selectedMemories = computed(() => memories.value.filter((memory) => selected.value.has(memory.id)));
const allSelected = computed<boolean | "indeterminate">(() => {
  if (selected.value.size === 0) return false;
  return selected.value.size === memories.value.length ? true : "indeterminate";
});

function setSelected(id: string, on: boolean) {
  const next = new Set(selected.value);
  if (on) next.add(id);
  else next.delete(id);
  selected.value = next;
}

function toggleAll(value: boolean | "indeterminate") {
  selected.value = value === true ? new Set(memories.value.map((memory) => memory.id)) : new Set();
}

// ── Create and edit ─────────────────────────────────────────────────────
const editorOpen = ref(false);
const editing = ref<Memory | null>(null);

function openEditor(memory: Memory | null) {
  editing.value = memory;
  editorOpen.value = true;
}

function onSaved(memory: Memory, created: boolean) {
  if (created) {
    toaster.show({ id: STATUS_TOAST, tone: "success", title: "Memory added" });
    void refresh();
    return;
  }
  // Keep the search score the row was found with; the saved copy doesn't carry one.
  memories.value = memories.value.map((m) => (m.id === memory.id ? { ...memory, similarity: m.similarity } : m));
  toaster.show({ id: STATUS_TOAST, tone: "success", title: "Memory saved" });
  void loadOverview();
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

    <div class="memories__results">
      <div class="memories__head">
        <DsSelectionBar class="memories__selection" :count="selected.size" @clear="selected = new Set()">
          <template #actions>
            <DsButton size="sm" @click="markReviewed(selectedMemories)">Mark reviewed</DsButton>
            <DsButton size="sm" @click="openTags('add')">Add tags</DsButton>
            <DsButton size="sm" :disabled="!selectedTags.length" @click="openTags('remove')">Remove tags</DsButton>
            <DsButton size="sm" variant="destructive" @click="askDelete(selectedMemories)">Delete</DsButton>
          </template>
        </DsSelectionBar>
        <div class="memories__list-head" :inert="selected.size > 0">
          <div class="memories__list-info">
            <DsCheckbox v-if="memories.length && !loadError" :model-value="allSelected" @update:model-value="toggleAll">
              Select all shown
            </DsCheckbox>
            <span v-if="!loadError && (!loading || memories.length)" class="memories__summary">{{ summary }}</span>
          </div>
          <div class="memories__list-actions">
            <DsButton variant="primary" size="sm" icon-only-below="md" @click="openEditor(null)">
              <template #icon><Plus :size="18" :stroke-width="1.75" /></template>
              New memory
            </DsButton>
          </div>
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
          <ul class="memories__rows">
            <MemoryRow
              v-for="memory in memories"
              :key="memory.id"
              :memory="memory"
              :selected="selected.has(memory.id)"
              @update:selected="setSelected(memory.id, $event)"
              @reviewed="markReviewed([memory])"
              @edit="openEditor(memory)"
              @remove="askDelete([memory])"
            />
          </ul>
          <div v-if="hasMore" class="memories__more">
            <DsButton :loading="loadingMore" @click="loadMore">
              Show more ({{ total - memories.length }} left)
            </DsButton>
          </div>
        </template>
      </section>
    </div>

    <MemoryDialog
      v-model:open="editorOpen"
      :memory="editing"
      :tag-suggestions="tagNames"
      :core="overview?.core"
      @saved="onSaved"
    />

    <BulkTagDialog
      v-model:open="tagOpen"
      :mode="tagMode"
      :count="selected.size"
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

/* The selection bar takes the list heading's place while rows are selected, so it needs no band of its own. */
.memories__head {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.memories__head > * {
  grid-area: 1 / 1;
}

.memories__selection {
  z-index: 1;
  pointer-events: none;
}

.memories__selection > .ds-selection-bar {
  pointer-events: auto;
}

/* On a phone the bulk actions wrap instead of pushing the page sideways. */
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

.memories__list-info,
.memories__list-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ds-space-2) var(--ds-space-3);
  min-width: 0;
}

.memories__list-actions {
  flex: none;
  margin-left: auto;
}

/* New memory stays on the heading's line; the count wraps under "Select all shown" instead. */
.memories__list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ds-space-3);
  padding: var(--ds-space-2) var(--ds-space-3);
  border-bottom: 1px solid var(--ds-border-strong);
}

.memories__summary {
  color: var(--ds-text-muted);
  font-size: var(--ds-type-secondary-size);
}

.memories__rows {
  margin: 0;
  padding: 0;
  list-style: none;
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
