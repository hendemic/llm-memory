<script setup lang="ts">
import { Plus } from "@lucide/vue";
import { nextTick, useTemplateRef, watch } from "vue";
import DsButton from "./DsButton.vue";

/**
 * A quiet "+ Add …" line at the end of a document-like list. Pressing it swaps the
 * line for whatever the default slot renders (typically a `DsTitleLine`) in the same
 * spot; the caller closes it again through `v-model:open`, and focus comes back to the
 * line unless the user already moved it elsewhere (closing because they clicked away).
 *
 * It's the trigger of `DsInlineComposer` without the composer's form, sharing its
 * styles. `appearance` matches what it adds:
 * - `heading` (default): reads as the next group's heading, in the heading role. It's
 *   flush, so the "+" starts on the content edge in line with the headings above.
 *   `tone="muted"` dims it to `--ds-text-subtle` at rest, as a ghost add trigger.
 * - `row`: the next row of a checklist, a ghost `DsChecklistRow` with the "+" where
 *   the checkbox sits. Always subtle at rest.
 *
 * It's the keyboard- and screen-reader-reachable way in (a `DsInsertGutter` is only a
 * pointer shortcut), so it's always visible, never revealed on hover.
 */
const {
  label,
  appearance = "heading",
  tone = "default",
} = defineProps<{
  /** The line's text ("Add grocer"). */
  label: string;
  appearance?: "heading" | "row";
  /** `muted` dims a heading line to subtle at rest. Rows are always subtle. */
  tone?: "default" | "muted";
}>();

const open = defineModel<boolean>("open", { default: false });

defineSlots<{ default?: () => unknown }>();

const root = useTemplateRef<HTMLElement>("root");
const trigger = useTemplateRef<{ $el: HTMLElement }>("trigger");

// Closing puts focus back on the line, unless the user already moved it somewhere
// else. Runs before the slot content unmounts, so focus still inside it means "ours".
watch(open, async (isOpen, wasOpen) => {
  if (isOpen || !wasOpen) return;
  const active = document.activeElement;
  const ours = !active || active === document.body || !!root.value?.contains(active);
  if (!ours) return;
  await nextTick();
  trigger.value?.$el.focus();
});
</script>

<template>
  <div ref="root" class="ds-add-line" :data-open="open || undefined">
    <slot v-if="open" />
    <DsButton
      v-else
      ref="trigger"
      variant="ghost"
      :class="`ds-add-line--${appearance}`"
      :flush="appearance === 'heading'"
      :data-tone="appearance === 'heading' && tone === 'muted' ? 'muted' : undefined"
      @click="open = true"
    >
      <template #icon>
        <Plus :size="appearance === 'row' ? 20 : 18" :stroke-width="appearance === 'row' ? 1.75 : 2" />
      </template>
      {{ label }}
    </DsButton>
  </div>
</template>

<style>
@layer components {
  .ds-add-line {
    min-width: 0;
  }
}
</style>
<style src="./add-line.css"></style>
