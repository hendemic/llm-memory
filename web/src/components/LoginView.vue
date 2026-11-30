<script setup lang="ts">
import { DsAuthCard, DsButton, DsFormField, DsPasswordField } from "@hendemic/ds";
import { onMounted, ref, useTemplateRef } from "vue";
import { api, messageOf } from "../api";

const emit = defineEmits<{ "signed-in": [] }>();

const passphrase = ref("");
const error = ref("");
const pending = ref(false);
const field = useTemplateRef<InstanceType<typeof DsPasswordField>>("field");

onMounted(() => field.value?.focus());

async function submit() {
  if (pending.value || !passphrase.value) return;
  pending.value = true;
  error.value = "";
  try {
    await api.login(passphrase.value);
    emit("signed-in");
  } catch (err) {
    error.value = messageOf(err);
    passphrase.value = "";
    field.value?.focus();
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <DsAuthCard as="form" title="llm-memory" subtitle="Sign in to view and edit memories." @submit.prevent="submit">
    <DsFormField label="Owner passphrase" :error="error">
      <DsPasswordField ref="field" v-model="passphrase" required />
    </DsFormField>
    <template #actions>
      <DsButton variant="primary" type="submit" block :loading="pending">Sign in</DsButton>
    </template>
  </DsAuthCard>
</template>
