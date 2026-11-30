import { defineComponent, h, type PropType, type Slot } from "vue";
import DsDropCell, { type DsDropEffect } from "./DsDropCell.vue";

/**
 * Internal to DsWeekGrid: one cell, as its own component so a cell re-renders only
 * when its own inputs change (its items array, selected flag) or its own hover /
 * drag-over state does, not whenever anything in the grid does.
 *
 * The grid's `cell` slot arrives as a prop rather than as slot content on purpose:
 * slot content written inside the grid's `v-for` would be compiled as a dynamic slot,
 * which forces all 21 cells to re-render on every grid render.
 */
export default defineComponent({
  name: "DsWeekGridCellHost",
  props: {
    day: { type: String, required: true },
    row: { type: String, required: true },
    items: { type: Array as PropType<readonly unknown[]>, required: true },
    label: { type: String, required: true },
    addLabel: { type: String, required: true },
    selected: { type: Boolean, default: false },
    dropEffect: {
      type: [String, Function] as PropType<DsDropEffect | ((event: DragEvent) => DsDropEffect)>,
      default: undefined,
    },
    renderCell: { type: Function as PropType<Slot>, default: undefined },
  },
  emits: {
    select: (_cell: { day: string; row: string }, _event: MouseEvent) => true,
    add: (_cell: { day: string; row: string }, _event: MouseEvent) => true,
    drop: (_cell: { day: string; row: string }, _event: DragEvent, _effect: Exclude<DsDropEffect, "none">) => true,
  },
  setup(props, { emit }) {
    const cell = () => ({ day: props.day, row: props.row });
    return () =>
      h(
        DsDropCell,
        {
          label: props.label,
          addLabel: props.addLabel,
          selected: props.selected,
          dropEffect: props.dropEffect,
          onSelect: (event: MouseEvent) => emit("select", cell(), event),
          onAdd: (event: MouseEvent) => emit("add", cell(), event),
          onDrop: (event: DragEvent, effect: Exclude<DsDropEffect, "none">) => emit("drop", cell(), event, effect),
        },
        { default: () => props.renderCell?.({ day: props.day, row: props.row, items: props.items }) }
      );
  },
});
