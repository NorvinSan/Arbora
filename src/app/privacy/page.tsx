import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";

export const metadata: Metadata = { title: "Política de privacidad" };
// The contact address and the hosting provider come from the environment, which is read on each visit.
export const dynamic = "force-dynamic";

// Update the date whenever the text, or what the app stores, changes.
const updated = "25 de diciembre de 2026";

export default function PrivacyPage() {
  const setting = (name: string) => process.env[name]?.trim() || undefined;
  const email = setting("PRIVACY_CONTACT_EMAIL"), hosting = setting("PRIVACY_HOSTING");
  const address = email && <a className="text-link" href={`mailto:${email}`}>{email}</a>;

  const request = address ? <>escribiendo a {address}</> : "a la administración del servicio";

  const sections: [title: string, body: ReactNode][] = [
    ["Datos que se tratan", <ul key="data">
      <li>Cuenta: nombre, correo electrónico y contraseña, almacenada de forma irreversible.</li>
      <li>Acceso: fecha, dirección IP y navegador.</li>
      <li>Contenido: información, fotografías, documentos e historias incorporados a los árboles, incluidos los metadatos de los archivos.</li>
      <li>Registros técnicos de errores.</li>
    </ul>],
    ["Finalidad y base legal", <p key="purpose">Los datos se utilizan únicamente para prestar el servicio solicitado y, por interés legítimo, para proteger las cuentas y resolver errores. No se emplean con fines publicitarios ni para elaborar perfiles.</p>],
    ["Acceso y terceros", <p key="access">Cada árbol es accesible solo para su propietario y las personas que tienen acceso a él. La administración del servicio accede a los datos únicamente para mantener el servicio o atender solicitudes. {hosting ? `Los datos se alojan en ${hosting}, que los trata por cuenta de Arbora.` : "Los datos se alojan en los servidores de Arbora."} No se venden ni se ceden a terceros.</p>],
    ["Datos de otras personas", <p key="others">Quien incorpore datos de personas vivas debe contar con su autorización o, si son menores de edad, con la de sus padres o tutores. Cualquier persona que figure en un árbol puede solicitar el acceso, la corrección o la eliminación de sus datos {request}.</p>],
    ["Cookies y almacenamiento local", <p key="cookies">Arbora utiliza una única cookie, necesaria para mantener la sesión, que caduca tras siete días de inactividad. El navegador almacena además el tema elegido, la última posición en el árbol y los borradores de historias. No se utilizan cookies publicitarias ni de análisis.</p>],
    ["Conservación", <ul key="retention">
      <li>Cuenta y contenido: hasta que se eliminan. El borrado es inmediato y alcanza a las copias de seguridad cuando estas se renuevan.</li>
      <li>Datos de acceso: hasta el cierre de la sesión o, como máximo, un día después de que caduque.</li>
      <li>Registros de errores: hasta que se resuelve la incidencia.</li>
    </ul>],
    ["Derechos", <p key="rights">Puedes acceder a tus datos, corregirlos, exportarlos, eliminarlos y oponerte a su tratamiento o limitarlo. Los árboles se exportan y se eliminan desde sus ajustes. La eliminación de la cuenta y los demás derechos se solicitan {request}. También puedes reclamar ante la autoridad de protección de datos de tu país.</p>],
    ["Cambios", <p key="changes">Cualquier modificación de esta política se publicará en esta página con su fecha de actualización.</p>],
  ];

  return <div className="page-shell min-h-dvh py-4">
    <Brand href="/" label="Arbora, inicio" className="w-fit" />
    <main className="mx-auto max-w-[68ch] py-12 leading-relaxed sm:py-16 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
      <h1 className="page-title">Política de privacidad</h1>
      <p className="mt-3 text-sm text-muted-foreground">Última actualización: {updated}</p>
      <p className="mt-10 border-t pt-10">Esta política describe qué datos personales trata Arbora, con qué finalidad y durante cuánto tiempo.</p>
      <div className="mt-8 space-y-8">
        {sections.map(([title, body], index) => <section key={title} aria-labelledby={`seccion-${index + 1}`}>
          <h2 id={`seccion-${index + 1}`} className="mb-2 text-lg font-semibold">{index + 1}. {title}</h2>
          {body}
        </section>)}
      </div>
      <Link href="/" className="text-link mt-10 inline-flex min-h-11 items-center text-sm">Volver al inicio</Link>
    </main>
  </div>;
}
