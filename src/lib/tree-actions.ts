"use server";

import { revalidatePath } from "next/cache";
import { addPerson, createTree, deletePerson, deleteTree, updateBiography, updatePerson, updateTree } from "@/lib/tree-mutations";
import { addPersonSchema, createTreeSchema, deletePersonSchema, deleteTreeSchema, updateBiographySchema, updatePersonSchema, updateTreeSchema } from "@/lib/tree-form-schemas";
import { validatedAction } from "@/lib/validated-action";
import type { ActionResult } from "@/lib/action-result";

export async function createTreeAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return validatedAction(input, createTreeSchema, "createTree", createTree,
    () => revalidatePath("/dashboard"), () => "No se pudo crear el árbol. Inténtalo de nuevo.");
}

export async function addPersonAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return validatedAction(input, addPersonSchema, "addPerson", addPerson,
    ({ treeId }) => revalidatePath(`/dashboard/trees/${treeId}`),
    () => "No se pudo agregar la persona. Inténtalo de nuevo.");
}

export async function updatePersonAction(input: unknown): Promise<ActionResult> {
  return validatedAction(input, updatePersonSchema, "updatePerson", updatePerson,
    ({ treeId }) => revalidatePath(`/dashboard/trees/${treeId}`, "layout"),
    () => "No se pudieron guardar los datos. Inténtalo de nuevo.");
}

export async function updateBiographyAction(input: unknown): Promise<ActionResult> {
  return validatedAction(input, updateBiographySchema, "updateBiography", updateBiography,
    ({ treeId }) => revalidatePath(`/dashboard/trees/${treeId}`, "layout"),
    () => "No se pudo guardar la biografía. Inténtalo de nuevo.");
}

// Does not revalidate the deleted person's own page: the caller navigates away from it.
export async function deletePersonAction(input: unknown): Promise<ActionResult> {
  return validatedAction(input, deletePersonSchema, "deletePerson", deletePerson,
    ({ treeId }) => { revalidatePath(`/dashboard/trees/${treeId}`); revalidatePath(`/dashboard/trees/${treeId}/people`); },
    () => "No se pudo eliminar a la persona. Inténtalo de nuevo.");
}

export async function updateTreeAction(input: unknown): Promise<ActionResult> {
  return validatedAction(input, updateTreeSchema, "updateTree", updateTree,
    ({ treeId }) => { revalidatePath("/dashboard"); revalidatePath(`/dashboard/trees/${treeId}`, "layout"); },
    () => "No se pudo guardar el árbol. Inténtalo de nuevo.");
}

export async function deleteTreeAction(input: unknown): Promise<ActionResult> {
  return validatedAction(input, deleteTreeSchema, "deleteTree", deleteTree,
    () => revalidatePath("/dashboard"), () => "No se pudo eliminar el árbol. Inténtalo de nuevo.");
}
