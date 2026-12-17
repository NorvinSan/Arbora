"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createTreeAction } from "@/lib/tree-actions";
import { createTreeSchema } from "@/lib/tree-form-schemas";

export function CreateTreeForm({ onBusyChange }: { onBusyChange?: (busy: boolean) => void } = {}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.input<typeof createTreeSchema>, unknown, z.output<typeof createTreeSchema>>({
    resolver: zodResolver(createTreeSchema),
    defaultValues: { name: "", description: "" },
  });

  const submit = handleSubmit(async (values) => {
    setError("");
    onBusyChange?.(true);
    try {
      const result = await createTreeAction(values);
      if (!result.ok) return setError(result.message);
      router.push(`/dashboard/trees/${result.id}?guide=1`);
    } catch {
      setError("No se pudo conectar con el servidor. Inténtalo de nuevo.");
    } finally {
      onBusyChange?.(false);
    }
  });

  return (
    <Card id="crear-arbol">
      <CardHeader>
        <CardTitle>Crear un árbol familiar</CardTitle>
        <CardDescription className="leading-6">Dale un nombre a tu historia. Después podrás añadir personas y sus vínculos.</CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="tree-name">Nombre del árbol</Label>
            <Input id="tree-name" placeholder="Mi familia" aria-invalid={!!errors.name} disabled={isSubmitting} {...register("name")} />
            {errors.name && <p role="alert" className="text-sm text-red-700">{errors.name.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="tree-description">Descripción (opcional)</Label>
          <textarea id="tree-description" rows={3} placeholder="Una breve nota sobre este árbol…" aria-invalid={!!errors.description} disabled={isSubmitting} className="field-textarea" {...register("description")} />
            {errors.description && <p role="alert" className="text-sm text-red-700">{errors.description.message}</p>}
          </div>
          {error && <p role="alert" className="form-error">{error}</p>}
          <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? "Creando…" : "Crear árbol"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
