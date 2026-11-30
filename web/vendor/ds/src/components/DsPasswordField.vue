<script setup lang="ts">
import { Eye, EyeOff } from "@lucide/vue";
import { ref, useTemplateRef } from "vue";
import DsIconButton from "./DsIconButton.vue";
import DsTextField from "./DsTextField.vue";

/**
 * Password input on `DsTextField`. It stays `type="password"` unless the user
 * reveals it, so password managers recognise it. Autocomplete defaults to
 * `current-password`; pass `autocomplete="new-password"` on sign-up and reset forms.
 *
 * Clearing the value after a failed submit is the page's job.
 */
const {
  revealable = true,
  revealLabel = "Show password",
  size = "md",
  placeholder,
  id,
  invalid = false,
  disabled = false,
  readonly = false,
  required = false,
} = defineProps<{
  /** Shows the reveal toggle. */
  revealable?: boolean;
  /** Accessible name of the toggle; its pressed state says whether it's on. */
  revealLabel?: string;
  size?: "md" | "sm";
  placeholder?: string;
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
}>();

const model = defineModel<string>({ default: "" });
const revealed = ref(false);
const field = useTemplateRef<InstanceType<typeof DsTextField>>("field");

// Focus stays on the toggle, so its pressed state is announced and phones don't
// raise the keyboard just because the user peeked.
function toggle() {
  revealed.value = !revealed.value;
}

defineExpose({ focus: () => field.value?.focus() });
</script>

<template>
  <DsTextField
    ref="field"
    v-model="model"
    :type="revealed ? 'text' : 'password'"
    autocomplete="current-password"
    autocapitalize="off"
    spellcheck="false"
    :size="size"
    :placeholder="placeholder"
    :id="id"
    :invalid="invalid"
    :disabled="disabled"
    :readonly="readonly"
    :required="required"
  >
    <template v-if="$slots.leading" #leading><slot name="leading" /></template>
    <template v-if="revealable" #trailing>
      <DsIconButton
        class="ds-field-action"
        :label="revealLabel"
        :aria-pressed="revealed"
        :disabled="disabled"
        @click="toggle"
      >
        <component :is="revealed ? EyeOff : Eye" :size="size === 'sm' ? 16 : 20" :stroke-width="1.75" />
      </DsIconButton>
    </template>
  </DsTextField>
</template>
