<script setup lang="ts">
import {
  DsButton,
  DsCallout,
  DsCheckbox,
  DsConfirmDialog,
  DsEmptyState,
  DsFormField,
  DsPageHeader,
  DsSearchField,
  DsSegmentedControl,
  DsSelectionBar,
  DsSkeletonList,
  DsStatGrid,
  DsStatTile,
  DsTagInput,
  useToaster,
  type DsSegmentedItem,
} from "@hendemic/ds";
import { LogOut, Plus } from "@lucide/vue";
import { computed, onMounted, ref, watch } from "vue";
import { api, messageOf, type MemoryFilter } from "../api";
import type { Memory, Order, Overview, Scope } from "../types";
import BulkTagDialog from "./BulkTagDialog.vue";
import MemoryDialog from "./MemoryDialog.vue";
import MemoryRow from "./MemoryRow.vue";

const emit = defineEmits<{ "signed-out": [] }>();
const toaster = useToaster();

const PAGE_SIZE = 50;
// One slot for "it worked" toasts, so a run of quick edits replaces the message instead of stacking them.
const STATUS_TOAST = "memories-status";
const scopes: DsSegmentedItem<Scope>[] = [
  { value: "all", label: "All" },
  { value: "core", label: "Core" },
  { value: "topical", label: "Topical" },
];
const orders: DsSegmentedItem<Order>[] = [
  { value: "newest", label: "Newest" },
  { value: "review", label: "Review due" },
];

// ── Filters ─────────────────────────────────────────────────────────────
const searchText = ref("");
const query = ref("");
const scope = ref<Scope>("all");
const filterTags = ref<string[]>([]);
const order = ref<Order>("newest");
const filter = computed<MemoryFilter>(() => ({
  query: query.value,
  scope: scope.value,
  tags: filterTags.value,
  order: order.value,
}));
const searching = computed(() => query.value !== "");
const filtered = computed(() => searching.value || scope.value !== "all" || filterTags.value.length > 0);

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
watch(filter, load);
onMounted(refresh);

const hasMore = computed(() => !searching.value && memories.value.length < total.value);
const tagNames = computed(() => overview.value?.topics.map((topic) => topic.tag) ?? []);
const summary = computed(() => {
  const count = total.value;
  const noun = count === 1 ? "memory" : "memories";
  if (searching.value) return `${count} ${count === 1 ? "match" : "matches"} for “${query.value}”, closest first`;
  const sorted = order.value === "review" ? "least recently reviewed first" : "newest first";
  return `${count} ${filtered.value ? "matching " : ""}${noun}, ${sorted}`;
});

function clearFilters() {
  searchText.value = "";
  query.value = "";
  scope.value = "all";
  filterTags.value = [];
}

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
    // In review order the reviewed rows drop to the end, so reload rather than patch in place.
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
    <DsPageHeader title="Memories" :hide-title-below="false" :divider="false">
      <template #actions>
        <DsButton variant="primary" @click="openEditor(null)">
          <template #icon><Plus :size="20" :stroke-width="1.75" /></template>
          New memory
        </DsButton>
        <DsButton variant="ghost" icon-only-below="md" @click="signOut">
          <template #icon><LogOut :size="20" :stroke-width="1.75" /></template>
          Sign out
        </DsButton>
      </template>
    </DsPageHeader>

    <DsStatGrid :columns="3">
      <DsStatTile label="Memories" :value="overview?.total" :loading="!overview" />
      <DsStatTile
        label="Core memories"
        :value="overview?.core.count"
        :caption="overview && `of ${overview.core.max_count} allowed`"
        :loading="!overview"
      />
      <DsStatTile
        label="Core characters"
        :value="overview?.core.chars.toLocaleString()"
        :caption="overview && `of ${overview.core.max_chars.toLocaleString()} allowed`"
        :loading="!overview"
      />
    </DsStatGrid>

    <section class="memories__filters" aria-label="Filters">
      <DsSearchField v-model="searchText" placeholder="Search by meaning" label="Search memories" />
      <div class="memories__filter-row">
        <DsSegmentedControl v-model="scope" :items="scopes" size="sm" label="Show" />
        <DsSegmentedControl v-model="order" :items="orders" size="sm" label="Sort" />
        <DsFormField class="memories__tag-filter" label="Filter by tag" hide-label>
          <DsTagInput v-model="filterTags" :suggestions="tagNames" :creatable="false" size="sm" placeholder="Filter by tag" />
        </DsFormField>
      </div>
    </section>

    <div class="memories__results">
      <DsSelectionBar :count="selected.size" @clear="selected = new Set()">
        <template #actions>
          <DsButton size="sm" @click="markReviewed(selectedMemories)">Mark reviewed</DsButton>
          <DsButton size="sm" @click="openTags('add')">Add tags</DsButton>
          <DsButton size="sm" :disabled="!selectedTags.length" @click="openTags('remove')">Remove tags</DsButton>
          <DsButton size="sm" variant="destructive" @click="askDelete(selectedMemories)">Delete</DsButton>
        </template>
      </DsSelectionBar>

      <DsCallout v-if="loadError" tone="danger" title="Couldn't load memories">
        {{ loadError }}
        <template #actions><DsButton size="sm" @click="refresh">Try again</DsButton></template>
      </DsCallout>

      <section v-else class="memories__list" :aria-busy="loading">
        <DsSkeletonList v-if="loading && !memories.length" :rows="6" />
        <DsEmptyState
          v-else-if="!memories.length"
          :title="filtered ? 'No memories match' : 'No memories yet'"
          :description="filtered ? 'Try a different search or fewer filters.' : 'Add one here, or let Claude save them as you talk.'"
        >
          <template #actions>
            <DsButton v-if="filtered" @click="clearFilters">Clear filters</DsButton>
            <DsButton v-else variant="primary" @click="openEditor(null)">New memory</DsButton>
          </template>
        </DsEmptyState>
        <template v-else>
          <div class="memories__list-head">
            <DsCheckbox :model-value="allSelected" @update:model-value="toggleAll">Select all shown</DsCheckbox>
            <span class="memories__summary">{{ summary }}</span>
          </div>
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

/* The header is built for an app shell's padded pane; here it lines up with the page column. */
.memories > .ds-page-header {
  --_pad-x: 0px;
}

.memories__filters {
  display: grid;
  gap: var(--ds-space-3);
}

.memories__filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: start;
  gap: var(--ds-space-3);
}

.memories__tag-filter {
  flex: 1 1 16rem;
  min-width: 0;
}

.memories__list-head {
  display: flex;
  flex-wrap: wrap;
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
