"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type DefaultValues, type FieldValues, type Resolver, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { offline, type ActionResult } from "@/lib/action-result";

/** react-hook-form + zod + a server action returning ActionResult, with one error path. */
export function useActionForm<In extends FieldValues, Out extends FieldValues, R extends object = object>({ schema, defaultValues, action, onSuccess, networkError = offline.message }: {
  schema: z.ZodType<Out, In>;
  defaultValues: DefaultValues<In>;
  action: (values: Out) => Promise<ActionResult<R>>;
  onSuccess?: (result: { ok: true } & R, values: Out, form: UseFormReturn<In, unknown, Out>) => void | Promise<void>;
  networkError?: string;
}) {
  const [error, setError] = useState("");
  const form = useForm<In, unknown, Out>({ resolver: zodResolver(schema as never) as unknown as Resolver<In, unknown, Out>, defaultValues });
  const submit = form.handleSubmit(async (values) => {
    setError("");
    try {
      const result = await action(values);
      if (!result.ok) return setError(result.message);
      await onSuccess?.(result, values, form);
    } catch { setError(networkError); }
  });
  return { form, submit, error, setError, pending: form.formState.isSubmitting, errors: form.formState.errors };
}
