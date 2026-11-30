<script setup lang="ts">
import { DsSpinner, DsToaster } from "@hendemic/ds";
import { onMounted, ref } from "vue";
import { api, setSignedOutHandler } from "./api";
import LoginView from "./components/LoginView.vue";
import MemoriesView from "./components/MemoriesView.vue";

const state = ref<"loading" | "signed-out" | "signed-in">("loading");

setSignedOutHandler(() => {
  state.value = "signed-out";
});

onMounted(async () => {
  try {
    state.value = (await api.session()).authenticated ? "signed-in" : "signed-out";
  } catch {
    state.value = "signed-out";
  }
});
</script>

<template>
  <div v-if="state === 'loading'" class="page-loading"><DsSpinner label="Loading" /></div>
  <LoginView v-else-if="state === 'signed-out'" @signed-in="state = 'signed-in'" />
  <MemoriesView v-else @signed-out="state = 'signed-out'" />
  <DsToaster />
</template>
