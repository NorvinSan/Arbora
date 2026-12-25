import { z } from "zod";
import { isValidHistoricalDate } from "@/lib/historical-date";

export const MAX_PHOTO_SIZE = 10 * 1024 * 1024;
export const MAX_DOCUMENT_SIZE = 20 * 1024 * 1024;
export const uuidSchema = z.uuid();
export const mediaInputSchema = z.object({
  treeId: uuidSchema,
  mediaId: uuidSchema,
});
export const mediaPersonSchema = mediaInputSchema.extend({ personId: uuidSchema });
export const documentTypes = ["birth", "marriage", "death", "letter", "record", "other"] as const;
export const documentTypeLabels: Record<(typeof documentTypes)[number], string> = {
  birth: "Certificado de nacimiento", marriage: "Certificado de matrimonio", death: "Certificado de defunción",
  letter: "Carta", record: "Registro histórico", other: "Otro documento",
};
// Stored in a Postgres "date" column, so a year alone cannot be kept.
const fullDate = "Para un documento hace falta la fecha completa: día, mes y año. Si no la sabes, déjala vacía.";
export const documentMetadataSchema = mediaInputSchema.extend({
  title: z.string().trim().min(1, "Ponle un título.").max(200, "El título no puede superar 200 caracteres."),
  description: z.string().trim().max(1000, "La descripción no puede superar 1000 caracteres."),
  documentType: z.enum(documentTypes),
  historicalDate: z.string().refine((date) => isValidHistoricalDate(date, true), fullDate),
  personIds: z.array(uuidSchema).min(1, "Elige al menos a una persona.").max(50, "Elige a 50 personas como máximo.").refine((ids) => new Set(ids).size === ids.length),
});
export const photoMetadataSchema = documentMetadataSchema.pick({ treeId: true, mediaId: true, description: true, personIds: true });

export function validatePhoto(bytes: Uint8Array, mimeType: string, size: number): string | null {
  if (!Number.isInteger(size) || size < 1 || size > MAX_PHOTO_SIZE) return "La fotografía debe ocupar entre 1 byte y 10 MB.";
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value);
  const webp = bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  if (!((mimeType === "image/jpeg" && jpeg) || (mimeType === "image/png" && png) || (mimeType === "image/webp" && webp))) {
    return "Solo se permiten fotografías JPEG, PNG o WebP válidas.";
  }
  return null;
}

export function validateDocument(bytes: Uint8Array, mimeType: string, size: number): string | null {
  if (!Number.isInteger(size) || size < 1 || size > MAX_DOCUMENT_SIZE) return "El documento debe ocupar entre 1 byte y 20 MB.";
  if (mimeType !== "application/pdf" || bytes.length !== size || bytes.length < 8 ||
    String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-" ||
    !new TextDecoder().decode(bytes.slice(-1024)).includes("%%EOF")) return "Solo se permiten documentos PDF válidos.";
  return null;
}
