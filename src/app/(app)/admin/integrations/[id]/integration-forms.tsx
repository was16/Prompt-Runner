"use client";

import { useActionState } from "react";

import { FormField, SelectField } from "@/components/form-field";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import type { IntegrationId } from "@/config/integrations";
import { LIMITS } from "@/config/limits";

import { removeIntegrationAction, saveIntegrationAction, testIntegrationAction } from "../actions";

type SettingsFormProps = {
  id: IntegrationId;
  secret: "key" | "address";
  address?: string;
  sender?: string;
};

export function SettingsForm({ id, secret, address, sender }: SettingsFormProps) {
  const [state, action] = useActionState(saveIntegrationAction, null);
  const values = state?.values ?? { address, sender };
  return (
    <form action={action} className="max-w-lg space-y-4">
      <input type="hidden" name="id" value={id} />
      {secret === "address" ? (
        <FormField
          label="Server address"
          hint="The app's server must be able to reach it. For example http://localhost:11434"
          name="address"
          defaultValue={values.address}
          maxLength={LIMITS.serverAddress}
          autoComplete="off"
          spellCheck={false}
        />
      ) : (
        <FormField
          label="API key"
          hint="After saving, only the last four characters are shown."
          name="key"
          type="password"
          maxLength={LIMITS.apiKey}
          autoComplete="off"
        />
      )}
      {id === "resend" && (
        <FormField
          label="Sender"
          hint="For example Prompt Runner <runs@your-domain.com>. To change it, enter the key again."
          name="sender"
          defaultValue={values.sender}
          maxLength={LIMITS.sender}
          autoComplete="off"
          spellCheck={false}
        />
      )}
      <FormMessage result={state} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}

export function TestForm({ id, models }: { id: IntegrationId; models: string[] }) {
  const [state, action] = useActionState(testIntegrationAction, null);
  const model = state?.values?.model;
  return (
    <form action={action} className="max-w-lg space-y-4">
      <input type="hidden" name="id" value={id} />
      {id === "resend" && <p className="text-sm">Sends a short email to your own address.</p>}
      {id === "ollama" && (
        <FormField
          label="Model"
          hint="A model already downloaded on that server."
          name="model"
          defaultValue={model}
          maxLength={LIMITS.model}
          autoComplete="off"
          spellCheck={false}
        />
      )}
      {models.length > 0 && (
        <SelectField
          key={model}
          label="Model"
          hint="Asks one short question. This can cost a fraction of a cent."
          name="model"
          defaultValue={model}
        >
          {models.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
      )}
      <FormMessage result={state} />
      <SubmitButton variant="outline">Test connection</SubmitButton>
    </form>
  );
}

export function RemoveForm({ id }: { id: IntegrationId }) {
  const [state, action] = useActionState(removeIntegrationAction, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <FormMessage result={state} />
      <SubmitButton variant="destructive">Remove</SubmitButton>
    </form>
  );
}
