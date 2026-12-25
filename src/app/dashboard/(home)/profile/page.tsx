import type { Metadata } from "next";
import { PageHeader } from "@/components/page-parts";
import { PageTransition } from "@/components/page-transition";
import { NameForm, PasswordForm, ThemeChoice } from "@/components/profile-settings";
import { SettingsRow } from "@/components/settings-row";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Mi perfil" };

export default async function ProfilePage() {
  const { user } = await requireSession();
  return <PageTransition><div className="mx-auto max-w-3xl">
    <PageHeader title="Mi perfil" />
    <div className="mt-6 divide-y">
      <SettingsRow title="Tu nombre"><NameForm name={user.name} /></SettingsRow>
      <SettingsRow title="Correo electrónico" description="Con él inicias sesión. Por ahora no se puede cambiar."><p className="[overflow-wrap:anywhere]">{user.email}</p></SettingsRow>
      <SettingsRow title="En Arbora desde"><p>{new Date(user.createdAt).toLocaleDateString("es", { dateStyle: "long" })}</p></SettingsRow>
      <SettingsRow title="Apariencia" description="Solo en este navegador."><ThemeChoice /></SettingsRow>
      <SettingsRow title="Contraseña" description="Al cambiarla se cierran las demás sesiones abiertas."><PasswordForm email={user.email} /></SettingsRow>
    </div>
  </div></PageTransition>;
}
