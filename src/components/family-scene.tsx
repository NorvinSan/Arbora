import Image from "next/image";
import { cn } from "cn";

type Point = { x: number; y: number };
export type SceneMember = {
  id: string; name: string; fullName: string; years: string; at: Point; kin: string[]; story: string; moments: [date: string, text: string][];
};

/** Fictional. Each portrait is printed the way its decade would have: see the footer credit for the photographs. */
export const exampleFamily: SceneMember[] = [
  {
    id: "amparo", name: "Amparo", fullName: "Amparo Serrano", years: "1934 – 2019", at: { x: 334, y: 118 }, kin: ["julian", "teresa", "rosa"],
    story: "Cosía de noche para pagarse el billete de tren. Llegó a la ciudad con una maleta, dos vestidos y la dirección de una prima que ya se había mudado.",
    moments: [["Hacia 1934", "Nace en Almendral. El registro se perdió en la guerra."], ["Otoño de 1955", "Llega sola a la ciudad."], ["15 de marzo de 1957", "Se casa con Julián."]],
  },
  {
    id: "julian", name: "Julián", fullName: "Julián Ortega", years: "1931 – 1998", at: { x: 632, y: 96 }, kin: ["amparo", "teresa", "rosa"],
    story: "Arregló radios durante cuarenta años y nunca tiró una. En el garaje aparecieron setenta y tres, cada una con el nombre de su dueño en una etiqueta.",
    moments: [["2 de mayo de 1931", "Nace, el menor de seis."], ["Antes de 1950", "Entra de aprendiz en el taller."], ["1998", "Fallece en casa, con la radio puesta."]],
  },
  {
    id: "luis", name: "Luis", fullName: "Luis Marín", years: "n. 1955", at: { x: 130, y: 428 }, kin: ["teresa", "bruno", "adrian"],
    story: "Conoció a Teresa porque uno de los dos se equivocó de autobús. Él todavía asegura que el suyo era el correcto.",
    moments: [["1955", "Nace en el puerto."], ["Verano de 1981", "El autobús equivocado."], ["Junio de 1986", "Se casa con Teresa."]],
  },
  {
    id: "teresa", name: "Teresa", fullName: "Teresa Ortega", years: "n. 1958", at: { x: 462, y: 408 }, kin: ["amparo", "julian", "luis", "bruno", "adrian"],
    story: "Fue la primera de la casa en ir a la universidad. Su padre llevó el recibo de la matrícula en la cartera hasta el final.",
    moments: [["9 de enero de 1958", "Nace en casa."], ["1976", "Primera matrícula. El recibo está escaneado."], ["Junio de 1986", "Se casa con Luis."]],
  },
  {
    id: "rosa", name: "Rosa", fullName: "Rosa Ortega", years: "n. 1962", at: { x: 806, y: 388 }, kin: ["amparo", "julian"],
    story: "Se fue un año a Lisboa y se quedó once. Las cartas que le escribía a su madre están todas aquí, en orden, menos la de abril de 1989.",
    moments: [["1962", "Nace. Teresa pide que la devuelvan."], ["Hacia 1984", "Se muda a Lisboa."], ["Abril de 1989", "La carta que falta."]],
  },
  {
    id: "bruno", name: "Bruno", fullName: "Bruno Marín", years: "n. 1988", at: { x: 236, y: 722 }, kin: ["luis", "teresa"],
    story: "Aprendió a cocinar llamando a su abuela por teléfono. En las recetas que apuntó no hay gramos: dicen «lo que pida».",
    moments: [["Marzo de 1988", "Nace, con prisa."], ["2007", "Apunta la primera receta de Amparo."], ["2016", "Abre su propia cocina."]],
  },
  {
    id: "adrian", name: "Adrián", fullName: "Adrián Marín", years: "n. 1993", at: { x: 590, y: 734 }, kin: ["luis", "teresa"],
    story: "Empezó este árbol buscando una fecha de nacimiento. Encontró una carta, y después todo lo demás.",
    moments: [["1993", "Nace en noviembre."], ["Navidad de 2019", "Abre la caja de las cartas."], ["Desde entonces", "Pregunta a todo el mundo por todo."]],
  },
];

const branches: { d: string; of: string[] }[] = [
  { d: "M334 118 C420 148 540 130 632 96", of: ["amparo", "julian"] },
  { d: "M474 133 C478 250 456 280 462 408", of: ["amparo", "julian", "teresa"] },
  { d: "M474 133 C468 340 690 262 806 388", of: ["amparo", "julian", "rosa"] },
  { d: "M130 428 C230 456 360 442 462 408", of: ["luis", "teresa"] },
  { d: "M296 440 C300 570 232 590 236 722", of: ["luis", "teresa", "bruno"] },
  { d: "M296 440 C308 640 560 580 590 734", of: ["luis", "teresa", "adrian"] },
];

/** The example family drawn on a canopy. With `onSelect` every face is a button; without it, it is decoration. */
export function FamilyScene({ selected, onSelect, className }: { selected?: string; onSelect?: (id: string) => void; className?: string }) {
  const current = exampleFamily.find(({ id }) => id === selected);
  return <div aria-hidden={onSelect ? undefined : true} className={cn("relative aspect-[10/12] w-full [--face:21%] sm:aspect-[10/9] sm:[--face:18.5%]", className)}>
    <svg aria-hidden="true" viewBox="0 0 1000 900" preserveAspectRatio="none" fill="none" className="absolute inset-0 size-full overflow-visible stroke-on-ink">
      {branches.map(({ d, of }) => {
        const near = current && of.includes(current.id);
        return <path key={d} d={d} vectorEffect="non-scaling-stroke" strokeWidth={near ? 2 : 1.25} strokeLinecap="round"
          className={cn("transition-[stroke-opacity] duration-500", near ? "[stroke-opacity:0.85]" : "[stroke-opacity:0.3]")} />;
      })}
    </svg>
    {exampleFamily.map((member, index) => {
      const active = member.id === selected;
      const place = { left: `${member.at.x / 10}%`, top: `${member.at.y / 9}%`, animationDelay: `${index * 70}ms` };
      const look = "group absolute -mt-[calc(var(--face)/2)] flex w-(--face) -translate-x-1/2 flex-col items-center gap-1.5 outline-none animate-in fade-in-0 fill-mode-both duration-700";
      const inside = <>
        <span className={cn("relative block aspect-square w-full overflow-hidden rounded-full bg-ink-raised ring-1 ring-on-ink/40 outline-offset-[7px] outline-on-ink group-focus-visible:outline-2 transition-[scale,box-shadow] duration-300",
          onSelect && "group-hover:scale-105", active && "scale-110 ring-4 ring-on-ink group-hover:scale-110")}>
          <Image src={`/landing/${member.id}.jpg`} alt="" fill sizes="(min-width: 640px) 160px, 90px" loading="eager" className="object-cover" />
        </span>
        <span className={cn("text-center leading-tight whitespace-nowrap", active && "translate-y-1.5")}>
          <span className="block font-heading text-base font-medium sm:text-lg">{member.name}</span>
          <span className="block text-xs text-on-ink-muted tabular-nums">{member.years}</span>
        </span>
      </>;
      return onSelect
        ? <button key={member.id} type="button" aria-pressed={active} aria-label={`${member.fullName}, ${member.years}`} onClick={() => onSelect(member.id)} style={place} className={look}>{inside}</button>
        : <span key={member.id} style={place} className={look}>{inside}</span>;
    })}
  </div>;
}
