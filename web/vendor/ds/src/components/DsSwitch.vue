<script setup lang="ts">
import { Label, SwitchRoot, SwitchThumb } from "reka-ui";
import { useFieldControl } from "./field";

/**
 * On/off switch on reka Switch, for settings that apply immediately. The default slot
 * is the label (the whole row toggles); without one, `label` becomes the aria-label,
 * or wire `aria-labelledby` from a settings row.
 *
 * On is a setting's state, not orientation or an action, so it's plain selection:
 * a neutral text-colored track with a background-colored thumb.
 */
const {
  label,
  id,
  disabled = false,
  required = false,
  name,
} = defineProps<{
  label?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
}>();

const model = defineModel<boolean>({ default: false });
const control = useFieldControl(() => ({ id, disabled, required }));
</script>

<template>
  <div class="ds-switch" :data-disabled="control.disabled.value || undefined">
    <SwitchRoot
      :id="control.id.value"
      v-model="model"
      class="ds-switch__track"
      :disabled="control.disabled.value"
      :required="control.required.value"
      :name="name"
      :aria-label="$slots.default ? undefined : label"
      :aria-describedby="control.describedBy.value"
    >
      <SwitchThumb class="ds-switch__thumb" />
    </SwitchRoot>
    <Label v-if="$slots.default" :for="control.id.value" class="ds-switch__label"><slot /></Label>
  </div>
</template>

<style>
@layer components {
  .ds-switch {
    --_track-width: 3rem;
    --_track-height: 1.75rem;
    /* The thumb is inset equally on every side, so its circle shares the track's end centres. */
    --_inset: var(--ds-space-1);
    --_thumb: calc(var(--_track-height) - 2 * var(--_inset));
    display: inline-flex;
    align-items: center;
    gap: var(--ds-space-3);
    min-height: var(--ds-control-height);
    font-family: var(--ds-font-sans);
    color: var(--ds-text);
  }
  .ds-switch__track {
    position: relative;
    display: inline-flex;
    flex: none;
    align-items: center;
    box-sizing: border-box;
    width: var(--_track-width);
    height: var(--_track-height);
    margin: 0;
    padding: 0 var(--_inset);
    border: 0;
    border-radius: var(--ds-radius-pill);
    background: var(--ds-track);
    cursor: pointer;
    transition: background-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-switch__track[data-state="checked"] {
    background: var(--ds-text);
  }
  .ds-switch__track:focus-visible {
    outline: var(--ds-ring-width) solid var(--ds-focus-ring);
    outline-offset: var(--ds-ring-offset);
  }
  /* Off: muted thumb, which reads against the track in both themes (a background-colored
     thumb nearly vanishes on the light track). */
  .ds-switch__thumb {
    display: block;
    width: var(--_thumb);
    height: var(--_thumb);
    border-radius: var(--ds-radius-pill);
    background: var(--ds-text-muted);
    transition:
      translate var(--ds-duration-fast) var(--ds-ease),
      background-color var(--ds-duration-fast) var(--ds-ease);
  }
  .ds-switch__thumb[data-state="checked"] {
    translate: calc(var(--_track-width) - var(--_track-height)) 0;
    background: var(--ds-background);
  }
  .ds-switch__label {
    font-size: var(--ds-type-body-size);
    line-height: var(--ds-type-body-leading);
    cursor: pointer;
    user-select: none;
  }
  .ds-switch[data-disabled] {
    opacity: 0.4;
  }
  .ds-switch[data-disabled] :is(.ds-switch__track, .ds-switch__label) {
    cursor: not-allowed;
  }
  @media (prefers-reduced-motion: reduce) {
    .ds-switch__track,
    .ds-switch__thumb {
      transition: none;
    }
  }
}
</style>
