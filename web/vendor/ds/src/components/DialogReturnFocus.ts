import { injectDialogRootContext } from "reka-ui";
import { defineComponent, watch } from "vue";

/**
 * Internal. Rendered inside a reka DialogRoot to switch off focus return.
 *
 * Preventing `closeAutoFocus` isn't enough on its own: reka's modal content also
 * focuses its recorded trigger when it stops being present. Forgetting the trigger
 * the moment the dialog closes covers both paths.
 */
export default defineComponent({
  name: "DsDialogReturnFocus",
  props: { enabled: { type: Boolean, required: true } },
  setup(props) {
    const root = injectDialogRootContext();
    watch(
      root.open,
      (open) => {
        if (!open && !props.enabled) root.triggerElement.value = undefined;
      },
      { flush: "sync" }
    );
    return () => null;
  },
});
