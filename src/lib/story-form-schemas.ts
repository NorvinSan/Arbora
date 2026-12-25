import { z } from "zod";

// Stories are plain text. React renders them as text, and markup is rejected on
// both client and server so they cannot turn into executable HTML later.
const plainText = (max: number, missing: string) => z.string().trim().min(1, missing)
  .max(max, `No puede superar ${max.toLocaleString("es")} caracteres.`)
  .refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value), "Escribe texto sin etiquetas HTML.");

export const STORY_LIMITS = { title: 160, body: 10000 };

export const storySchema = z.object({
  treeId: z.string().uuid("El árbol no es válido."),
  title: plainText(STORY_LIMITS.title, "Ponle un título a la historia."),
  body: plainText(STORY_LIMITS.body, "Escribe la historia antes de guardarla."),
  personIds: z.array(z.string().uuid("La persona no es válida.")).max(100, "Puedes elegir hasta 100 personas.")
    .refine((ids) => new Set(ids).size === ids.length, "No repitas personas."),
});

export const updateStorySchema = storySchema.extend({ storyId: z.string().uuid("La historia no es válida.") });
export const deleteStorySchema = storySchema.pick({ treeId: true }).extend({ storyId: z.string().uuid("La historia no es válida.") });
