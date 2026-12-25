"use server";

import { revalidatePath } from "next/cache";
import { validatedAction } from "@/lib/validated-action";
import { documentMetadataSchema, mediaInputSchema, mediaPersonSchema, photoMetadataSchema } from "@/lib/media-validation";
import { deleteDocument, deletePhoto, removePhotoAssociation, setProfilePhoto, updateDocument, updatePhoto } from "@/lib/person-media";

// The whole tree: portraits also appear on the canvas, in lists and in stories.
function refresh({ treeId }: { treeId: string }) { revalidatePath(`/dashboard/trees/${treeId}`, "layout"); }
const errorMessage = () => "No se pudo modificar la foto. Inténtalo de nuevo.";

export async function setProfilePhotoAction(input: unknown) {
  return validatedAction(input, mediaPersonSchema, "setProfilePhoto",
    (userId, data) => setProfilePhoto(userId, data.treeId, data.mediaId, data.personId), refresh, errorMessage);
}

export async function removePhotoAssociationAction(input: unknown) {
  return validatedAction(input, mediaPersonSchema, "removePhotoAssociation",
    (userId, data) => removePhotoAssociation(userId, data.treeId, data.mediaId, data.personId), refresh, errorMessage);
}

export async function deletePhotoAction(input: unknown) {
  return validatedAction(input, mediaInputSchema, "deletePhoto",
    (userId, data) => deletePhoto(userId, data.treeId, data.mediaId), refresh, errorMessage);
}

export async function updatePhotoAction(input: unknown) {
  return validatedAction<typeof photoMetadataSchema, object>(input, photoMetadataSchema, "updatePhoto", updatePhoto, refresh, errorMessage);
}

export async function updateDocumentAction(input: unknown) {
  return validatedAction<typeof documentMetadataSchema, object>(input, documentMetadataSchema, "updateDocument",
    (userId, data) => updateDocument(userId, data.treeId, data.mediaId, data), refresh);
}
export async function deleteDocumentAction(input: unknown) {
  return validatedAction(input, mediaInputSchema, "deleteDocument",
    (userId, data) => deleteDocument(userId, data.treeId, data.mediaId), refresh);
}
