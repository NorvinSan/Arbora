import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { Brand } from "@/components/brand";
import { FirstName } from "@/components/first-name";
import { LivingFamily } from "@/components/living-family";
import { Button } from "@/components/ui/button";

const headline = "La historia de tu familia, persona a persona.";

export const metadata: Metadata = {
  title: { absolute: `Arbora · ${headline.slice(0, -1)}` },
  description: "Un árbol genealógico privado y de código abierto, con los momentos, las fotos, los documentos y las historias de cada persona.",
};

const dates = [
  ["15 de marzo de 1957", "cuando hay un acta"],
  ["Mayo de 1962", "cuando falta el día"],
  ["Hacia 1934", "cuando nadie está seguro"],
  ["Antes de 1950", "cuando solo queda una pista"],
];

const promises = [
  { title: "Cada cosa junto a su gente", text: "Fotos, actas en PDF e historias se guardan en la ficha de quienes aparecen en ellas. Una misma historia puede ser de varias personas a la vez." },
  { title: "Un árbol que se recorre", text: "Elige a alguien y verás a su familia alrededor: ascendientes, descendientes y parejas. También los hijos adoptivos y las segundas parejas." },
  { title: "Entra y sale cuando quieras", text: "Trae un árbol de otro programa con un archivo GEDCOM 7.0 y revísalo antes de guardarlo. Y llévate el tuyo en el mismo formato siempre que quieras." },
  { title: "Privado desde el principio", text: "Nadie ve un árbol sin acceso, ni siquiera con el enlace a una foto. Y como el código es abierto, cualquiera puede comprobarlo." },
];

export default function Home() {
  return <div className="min-h-dvh overflow-x-clip">
    <main>
      <LivingFamily header={
        <nav aria-label="Principal" className="page-shell flex max-w-7xl items-center justify-between gap-3 py-4">
          <Brand href="/" label="Arbora, inicio" className="outline-on-ink" />
          <div className="flex items-center gap-1 sm:gap-2">
            <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium outline-on-ink hover:bg-ink-raised sm:px-4">Iniciar sesión</Link>
            <Button asChild variant="on-ink" className="outline-on-ink max-sm:hidden"><Link href="/register">Crear cuenta</Link></Button>
          </div>
        </nav>
      }>
        <h1 className="font-heading text-balance text-[clamp(2.75rem,6.2vw,5.5rem)] leading-[0.98] font-medium tracking-[-0.03em]">{headline.split(" ").map((word, index) => <Fragment key={index}>
          {index > 0 && " "}<span className="arrive inline-block" style={{ animationDelay: `${100 + index * 70}ms` }}>{word}</span>
        </Fragment>)}</h1>
        <p className="arrive mt-6 max-w-[46ch] text-lg leading-relaxed text-on-ink-muted [animation-delay:600ms]">Arbora reúne a tu familia en un árbol que se puede recorrer: quién es quién, qué vivió cada uno y las historias que todavía alguien recuerda.</p>
        <div className="arrive mt-8 [animation-delay:700ms]"><Button asChild variant="on-ink" size="lg" className="group outline-on-ink"><Link href="/register">Empezar mi árbol <ArrowRight aria-hidden="true" className="transition-transform group-hover:translate-x-1" /></Link></Button></div>
      </LivingFamily>

      <section aria-labelledby="fechas" className="page-shell grid max-w-7xl gap-x-16 gap-y-8 py-20 sm:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="scroll-rise">
          <h2 id="fechas" className="font-heading text-4xl leading-[1.05] font-medium tracking-[-0.02em] sm:text-5xl">La memoria no siempre tiene fecha exacta.</h2>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-muted-foreground">Apunta lo que sabes, tal como lo sabes. Arbora lo ordena sin obligarte a inventar el resto.</p>
        </div>
        <dl className="self-end border-t">
          {dates.map(([date, when], index) => <div key={date} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 border-b py-4 sm:py-5">
            <dt className="font-heading text-2xl font-medium tracking-tight text-copper sm:text-3xl"><span className="scroll-focus inline-block" style={{ "--doubt": `${3 + index * 3}px` } as CSSProperties}>{date}</span></dt>
            <dd className="text-base text-muted-foreground">{when}</dd>
          </div>)}
        </dl>
      </section>

      <section aria-label="Qué puedes hacer con Arbora" className="page-shell max-w-7xl">
        <div className="grid gap-x-16 gap-y-12 border-t pt-14 sm:grid-cols-2 sm:gap-y-16 sm:pt-20">
          {promises.map(({ title, text }) => <div key={title} className="scroll-rise max-w-[52ch]">
            <h2 className="font-heading text-2xl leading-tight font-medium tracking-tight sm:text-3xl">{title}</h2>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-[1.0625rem]">{text}</p>
          </div>)}
        </div>
      </section>

      <section aria-labelledby="empezar" className="page-shell grid max-w-7xl items-center gap-x-16 gap-y-12 py-24 sm:py-32 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div className="flex flex-col items-start gap-8">
          <h2 id="empezar" className="max-w-[16ch] font-heading text-5xl leading-none font-medium tracking-[-0.03em] sm:text-7xl">Empieza por un nombre.</h2>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <Button asChild size="lg"><Link href="/register">Crear cuenta <ArrowRight aria-hidden="true" /></Link></Button>
            <p className="text-muted-foreground">¿Ya tienes una? <Link href="/login" className="text-link">Inicia sesión</Link></p>
          </div>
        </div>
        <FirstName className="w-full max-w-lg justify-self-center" />
      </section>
    </main>
    <footer className="border-t">
      <div className="page-shell flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-2 py-7 text-sm text-muted-foreground">
        <span>Arbora es un proyecto de código abierto.</span>
        <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-foreground">Política de privacidad</Link>
        <span>Fotografías ilustrativas de <a href="https://unsplash.com/license" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">Unsplash</a>, retocadas.</span>
      </div>
    </footer>
  </div>;
}
