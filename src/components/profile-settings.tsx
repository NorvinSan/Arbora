"use client";

import { useRouter } from "next/navigation";
import { PasswordInput } from "@/components/password-input";
import { chooseTheme, themes, useTheme } from "@/components/theme-switch";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard";
import { updateNameAction } from "@/lib/auth-actions";
import { authClient } from "@/lib/auth-client";
import { authResult } from "@/lib/auth-errors";
import { nameSchema, passwordSchema } from "@/lib/form-schemas";

export function NameForm({ name }: { name: string }) {
  const router = useRouter();
  const { form, submit, error, errors, pending } = useActionForm({
    schema: nameSchema,
    defaultValues: { name },
    action: updateNameAction,
    onSuccess: (_, values, { reset }) => { reset(values); toast("Guardaste tu nombre."); router.refresh(); },
  });
  const { isDirty } = form.formState;
  useUnsavedGuard(isDirty);
  return <form noValidate onSubmit={submit} className="space-y-4">
    <Field label="Nombre" error={errors.name?.message}>{(field) => <Input {...field} autoComplete="name" {...form.register("name")} />}</Field>
    <FormError>{error}</FormError>
    <Button type="submit" disabled={pending || !isDirty}>{pending ? "Guardando…" : "Guardar nombre"}</Button>
  </form>;
}

/** Goes through better-auth's own endpoint, not a server action: only there are wrong guesses rate limited. */
export function PasswordForm({ email }: { email: string }) {
  const { form, submit, error, errors, pending } = useActionForm({
    schema: passwordSchema,
    defaultValues: { currentPassword: "", newPassword: "", confirmation: "" },
    action: ({ currentPassword, newPassword }) => authResult(authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }), "password"),
    onSuccess: (_, __, { reset }) => { reset(); toast("Cambiaste tu contraseña. Se cerraron las demás sesiones."); },
  });
  useUnsavedGuard(form.formState.isDirty);
  return <form noValidate onSubmit={submit} className="space-y-4">
    <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
    <Field label="Contraseña actual" error={errors.currentPassword?.message}>{(field) => <PasswordInput {...field} autoComplete="current-password" {...form.register("currentPassword")} />}</Field>
    <Field label="Contraseña nueva" hint={errors.newPassword ? undefined : "Al menos 8 caracteres."} error={errors.newPassword?.message}>{(field) => <PasswordInput {...field} autoComplete="new-password" {...form.register("newPassword")} />}</Field>
    <Field label="Repite la contraseña nueva" error={errors.confirmation?.message}>{(field) => <PasswordInput {...field} autoComplete="new-password" {...form.register("confirmation")} />}</Field>
    <FormError>{error}</FormError>
    <Button type="submit" disabled={pending}>{pending ? "Cambiando…" : "Cambiar contraseña"}</Button>
  </form>;
}

export function ThemeChoice() {
  const theme = useTheme();
  return <fieldset className="grid max-w-md grid-cols-3 gap-2">
    <legend className="sr-only">Apariencia</legend>
    {themes.map(({ value, label, icon: Icon }) => <label key={value}
      className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-tint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
      <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => chooseTheme(value)} className="sr-only" />
      <Icon aria-hidden="true" className="size-4 text-muted-foreground" />{label}
    </label>)}
  </fieldset>;
}
