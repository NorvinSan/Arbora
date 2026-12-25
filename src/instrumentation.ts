export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  if (!process.env.PRIVACY_CONTACT_EMAIL?.trim()) {
    console.warn("Define PRIVACY_CONTACT_EMAIL antes de publicar Arbora: es el contacto que muestra /privacy.");
  }
  if (process.env.DATABASE_URL) (await import("@/lib/access-retention")).scheduleAccessDataDeletion();
}
