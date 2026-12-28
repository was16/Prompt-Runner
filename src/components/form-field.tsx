import type { ComponentProps, ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type FieldProps = { name: string; label: string; hint?: string };

const hintIdFor = ({ name, hint }: FieldProps) => (hint ? `${name}-hint` : undefined);

function Field({ children, ...field }: FieldProps & { children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={field.name}>{field.label}</Label>
      {children}
      {field.hint && (
        <p id={hintIdFor(field)} className="text-xs text-muted-foreground">
          {field.hint}
        </p>
      )}
    </div>
  );
}

export function FormField({ label, hint, name, ...props }: FieldProps & ComponentProps<typeof Input>) {
  const field = { label, hint, name };
  return (
    <Field {...field}>
      <Input id={name} name={name} aria-describedby={hintIdFor(field)} required {...props} />
    </Field>
  );
}

export function TextareaField({
  label,
  hint,
  name,
  ...props
}: FieldProps & ComponentProps<typeof Textarea>) {
  const field = { label, hint, name };
  return (
    <Field {...field}>
      <Textarea id={name} name={name} aria-describedby={hintIdFor(field)} required {...props} />
    </Field>
  );
}

export function SelectField({ label, hint, name, ...props }: FieldProps & ComponentProps<"select">) {
  const field = { label, hint, name };
  return (
    <Field {...field}>
      <select
        id={name}
        name={name}
        aria-describedby={hintIdFor(field)}
        required
        className="h-8 w-full rounded-lg border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        {...props}
      />
    </Field>
  );
}
