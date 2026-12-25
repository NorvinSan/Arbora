"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { Field, FormError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useActionForm } from "@/hooks/use-action-form";
import { authClient } from "@/lib/auth-client";
import { authResult } from "@/lib/auth-errors";
import { loginSchema, registerSchema } from "@/lib/form-schemas";
import { withNext } from "@/lib/safe-next";

/** The button stays busy until the next page replaces this one, so nobody submits twice. */
function useEnter(next: string) {
  const router = useRouter();
  const [entering, setEntering] = useState(false);
  return { entering, enter: () => { setEntering(true); router.replace(next); router.refresh(); } };
}

function AuthPage({ title, description, children, other }: { title: string; description: string; children: ReactNode; other: ReactNode }) {
  return <div className="w-full max-w-sm">
    <h1 className="page-title">{title}</h1>
    <p className="mt-3 text-muted-foreground">{description}</p>
    {children}
    <p className="mt-8 text-sm text-muted-foreground">{other}</p>
  </div>;
}

export function RegisterForm({ next }: { next: string }) {
  const { entering, enter } = useEnter(next);
  const { form, submit, error, errors, pending } = useActionForm({
    schema: registerSchema,
    defaultValues: { name: "", email: "", password: "" },
    action: (values) => authResult(authClient.signUp.email(values), "register"),
    onSuccess: enter,
  });
  const busy = pending || entering;
  return <AuthPage title="Crea tu cuenta" description="Es tuya, y tus árboles son privados."
    other={<>¿Ya tienes cuenta? <Link className="text-link" href={withNext("/login", next)}>Inicia sesión</Link></>}>
    <form noValidate onSubmit={submit} className="mt-8 space-y-5">
      <Field label="Nombre" error={errors.name?.message}>{(field) => <Input {...field} autoComplete="name" {...form.register("name")} />}</Field>
      <Field label="Correo electrónico" error={errors.email?.message}>{(field) => <Input {...field} type="email" autoComplete="email" {...form.register("email")} />}</Field>
      <Field label="Contraseña" hint={errors.password ? undefined : "Al menos 8 caracteres."} error={errors.password?.message}>{(field) => <PasswordInput {...field} autoComplete="new-password" {...form.register("password")} />}</Field>
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Creando tu cuenta…" : "Crear cuenta"}</Button>
    </form>
  </AuthPage>;
}

export function LoginForm({ next }: { next: string }) {
  const { entering, enter } = useEnter(next);
  const { form, submit, error, errors, pending } = useActionForm({
    schema: loginSchema,
    defaultValues: { email: "", password: "" },
    action: (values) => authResult(authClient.signIn.email(values), "login"),
    onSuccess: enter,
  });
  const busy = pending || entering;
  return <AuthPage title="Inicia sesión" description={next === "/dashboard" ? "Tu familia te espera donde la dejaste." : "Entra y te llevamos a la página que buscabas."}
    other={<>¿Aún no tienes cuenta? <Link className="text-link" href={withNext("/register", next)}>Regístrate</Link></>}>
    <form noValidate onSubmit={submit} className="mt-8 space-y-5">
      <Field label="Correo electrónico" error={errors.email?.message}>{(field) => <Input {...field} type="email" autoComplete="username" {...form.register("email")} />}</Field>
      <Field label="Contraseña" error={errors.password?.message}>{(field) => <PasswordInput {...field} autoComplete="current-password" {...form.register("password")} />}</Field>
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</Button>
    </form>
  </AuthPage>;
}
