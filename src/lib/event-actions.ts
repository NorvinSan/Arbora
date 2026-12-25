"use server";

import { revalidatePath } from "next/cache";
import { eventSchema, updateEventSchema, deleteEventSchema } from "@/lib/event-form-schemas";
import { createPersonEvent, updatePersonEvent, deletePersonEvent } from "@/lib/person-events";
import { postgresErrorCode, type ActionResult } from "@/lib/action-result";
import { validatedAction } from "@/lib/validated-action";

function refreshEvents({ treeId, personId }: { treeId: string; personId: string }) {
  revalidatePath(`/dashboard/trees/${treeId}`); // Cards show birth and death years.
  revalidatePath(`/dashboard/trees/${treeId}/people/${personId}`);
}

const duplicateMessage = (error: unknown) => postgresErrorCode(error) === "23505"
  ? "Ya existe un nacimiento o fallecimiento para esta persona." : "No se pudo guardar el acontecimiento. Inténtalo de nuevo.";

export async function createEventAction(input: unknown): Promise<ActionResult> {
  return validatedAction(input, eventSchema, "createEvent", createPersonEvent,
    refreshEvents, duplicateMessage);
}

export async function updateEventAction(input: unknown): Promise<ActionResult> {
  return validatedAction(input, updateEventSchema, "updateEvent", updatePersonEvent,
    refreshEvents, duplicateMessage);
}

export async function deleteEventAction(input: unknown): Promise<ActionResult> {
  return validatedAction(input, deleteEventSchema, "deleteEvent", deletePersonEvent,
    refreshEvents,
    () => "No se pudo eliminar el acontecimiento. Inténtalo de nuevo.");
}
