import { useId } from "reka-ui";
import { computed, type ComputedRef, inject, type InjectionKey } from "vue";

/**
 * What `DsFormField` hands to the control nested inside it, so the control can wire
 * `id`, `aria-describedby`, `aria-invalid` and `required` without the consumer
 * repeating them.
 */
export interface DsFieldContext {
  id: ComputedRef<string>;
  labelId: ComputedRef<string>;
  describedBy: ComputedRef<string | undefined>;
  invalid: ComputedRef<boolean>;
  required: ComputedRef<boolean>;
  disabled: ComputedRef<boolean>;
}

export const dsFieldKey: InjectionKey<DsFieldContext> = Symbol("ds-field");

/** A control's own props always win over what the surrounding field provides. */
export interface DsFieldControlProps {
  id?: string;
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  /** Extra ids the consumer wants announced alongside the field's help and message. */
  describedBy?: string;
}

export function useFieldControl(own: () => DsFieldControlProps) {
  const field = inject(dsFieldKey, null);
  const fallbackId = useId(undefined, "ds-control");

  const joinIds = (...ids: ReadonlyArray<string | undefined>) => [...new Set(ids.flatMap((i) => i?.split(" ") ?? []).filter(Boolean))].join(" ") || undefined;

  return {
    field,
    id: computed(() => own().id ?? field?.id.value ?? fallbackId),
    labelledBy: computed(() => field?.labelId.value),
    describedBy: computed(() => joinIds(own().describedBy, field?.describedBy.value)),
    invalid: computed(() => own().invalid || (field?.invalid.value ?? false)),
    disabled: computed(() => own().disabled || (field?.disabled.value ?? false)),
    required: computed(() => own().required || (field?.required.value ?? false)),
  };
}
