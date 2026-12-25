// A larger fictional family for looking at Arbora with real content: six generations in the demo account.
// Run `pnpm db:seed` first. It never touches other trees, and does nothing if this one already exists.
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { familyStory, familyTree, media, parentChild, partnership, person, personEvent, personMedia, storyPerson } from "../src/db/app-schema";
import { user } from "../src/db/schema";

config({ path: ".env.local", quiet: true });

type Event = typeof personEvent.$inferInsert;
/** "1950", "1950-06-02" and, for dates nobody is sure of, "~1950", "<1950" or ">1950". */
function when(text: string) {
  const qualifier: NonNullable<Event["qualifier"]> = ({ "~": "approximate", "<": "before", ">": "after" } as const)[text[0] as "~"] ?? "exact";
  const [year, month = null, day = null] = text.replace(/^[~<>]/, "").split("-").map(Number);
  return { year, month, day, qualifier };
}

type Member = { name: [given: string, family: string]; known?: string; born: string; bornIn?: string; died?: string; diedIn?: string; missing?: boolean; bio?: string; moments?: [type: Event["type"], date: string, title: string, description?: string, place?: string][] };
const family: Record<string, Member> = {
  baltasar: { name: ["Baltasar", "Montero Ruiz"], born: "~1889", bornIn: "Valdeolmo", died: "1951-11-03", diedIn: "Puerto Blanco",
    bio: "Bajó de la sierra a la costa con veinte años y un oficio: hacer toneles. Abrió el taller de la calle del Horno, el mismo que después sería de su hijo Joaquín.\n\nNadie conserva una fotografía suya. Lo que se sabe de él viene de un cuaderno de cuentas y de lo que Remedios contaba en la cocina.",
    moments: [["move", "~1909", "Llega a la costa", "Hizo el camino a pie en cuatro días.", "Puerto Blanco"], ["work", "1912", "Abre la tonelería", "El primer encargo fueron doce barriles para la lonja.", "Calle del Horno, 8"]] },
  remedios: { name: ["Remedios", "Luna Ortega"], born: "1894-08-31", bornIn: "Puerto Blanco", died: "1978-02-19", diedIn: "Puerto Blanco",
    bio: "Aprendió a leer con dieciséis años y ya no paró. Leía el periódico en voz alta para toda la calle y escribía las cartas de quien no sabía.\n\nEsperó noticias de su hijo Andrés hasta el último día. Cada Navidad ponía un plato de más en la mesa.",
    moments: [["education", "~1910", "Aprende a leer", "Le enseñó la maestra a cambio de pescado."], ["other", "1948", "El plato de más", "La primera Navidad sin noticias de Andrés."]] },
  eusebio: { name: ["Eusebio", "Pardo Gil"], born: "~1892", died: "<1960", moments: [["work", "~1920", "Farero", "Vivió once años en el faro con su familia.", "Cabo Raso"]] },
  carmen: { name: ["Carmen", "Vega Soler"], born: "1898", died: "1983-05-07" },

  joaquin: { name: ["Joaquín", "Montero Luna"], born: "1917-01-20", bornIn: "Puerto Blanco", died: "1994-09-12", diedIn: "Puerto Blanco",
    bio: "Tonelero, como su padre, hasta que dejaron de hacer falta toneles. Entonces hizo barcas, y cuando dejaron de hacer falta barcas, juguetes de madera para sus nietos.\n\nHablaba poco. Decía que las cosas bien hechas se explican solas.",
    moments: [["work", "1931", "Entra en el taller de su padre", "Tenía catorce años."], ["other", "1955", "La primera barca", "La llamó Vicenta. Todavía flota.", "Puerto Blanco"], ["work", "1982", "Cierra el taller", "Le regaló las herramientas a Ignacio."]] },
  vicenta: { name: ["Vicenta", "Pardo Vega"], born: "1921-04-05", bornIn: "Cabo Raso", died: "2009-12-01", diedIn: "Puerto Blanco",
    bio: "Nació en un faro y decía que por eso nunca le dio miedo la noche. Cosió los trajes de media comarca y guardó un retal de cada uno.\n\nSu receta de arroz con cabracho sigue en la nevera de Pilar, sujeta con un imán.",
    moments: [["work", "1938", "Empieza a coser", "Uniformes primero, vestidos de novia después."], ["other", "1974", "El libro de retales", "Pegó en un cuaderno un trozo de cada tela y anotó de quién era."]] },
  matilde: { name: ["Matilde", "Montero Luna"], known: "Tila", born: "1921-10-14", bornIn: "Puerto Blanco", died: "1999-07-22", diedIn: "Buenos Aires",
    bio: "Se fue a Buenos Aires con una maleta y la dirección de una pensión. Fue telefonista, traductora y, a los cincuenta, estudiante de Historia.\n\nEscribió a su familia el primer domingo de cada mes durante cuarenta y nueve años.",
    moments: [["move", "1950-03-11", "Embarca hacia Buenos Aires", "Viajó sola, en tercera clase.", "Buenos Aires"], ["education", "1976", "Se licencia en Historia", "La mayor de su promoción."], ["other", "1985-08", "Vuelve por primera vez", "Treinta y cinco años después. Reconoció la calle por el olor.", "Puerto Blanco"]] },
  andres: { name: ["Andrés", "Montero Luna"], born: "1924-06-02", bornIn: "Puerto Blanco", missing: true,
    bio: "El pequeño de los tres hermanos. Tocaba el acordeón de oído y quería ver el norte.\n\nSe enroló en un mercante en el otoño de 1947. La última postal llegó desde Bergen, en febrero de 1948. No se sabe qué fue de él, y la familia prefiere escribirlo así.",
    moments: [["work", "1947-10", "Se enrola en un mercante", "Como ayudante de cocina."], ["last_contact", "1948-02", "Última postal", "«Aquí la nieve no se acaba nunca. Vuelvo para la fiesta de agosto.»", "Bergen"], ["disappearance", "~1948", "Se pierde su rastro", "La naviera no conservó la lista de la tripulación."]] },

  consuelo: { name: ["Consuelo", "Montero Pardo"], born: "1948-03-19", died: "2020-04-08", bio: "Maestra durante treinta y ocho años en la misma escuela. Media ciudad aprendió a leer con ella, igual que su abuela Remedios quiso para todos.", moments: [["work", "1970", "Primera clase", "Cuarenta y un niños en un aula.", "Escuela del Muelle"], ["work", "2008", "Se jubila", "Aquel día fueron a despedirla tres generaciones de alumnos."]] },
  pilar: { name: ["Pilar", "Montero Pardo"], born: "1944-02-11", bornIn: "Puerto Blanco",
    bio: "La mayor, y la memoria de la casa. Si hay que saber quién sale en una foto, se le pregunta a ella.\n\nLlevó el puesto de pescado del mercado durante treinta años. Todavía limpia el pescado de Navidad porque, según dice, los demás lo estropean.",
    moments: [["work", "1961", "Primer día en el mercado", "Vendió todo antes de las once.", "Mercado de abastos"], ["other", "1995", "Empieza de nuevo con Julio", "Se conocieron en un curso de baile."], ["other", "2019-08-15", "Setenta y cinco años juntando a la familia", "Fueron treinta y uno a la mesa."]] },
  ramon: { name: ["Ramón", "Castell Mir"], born: "1940-09-30", died: "1988-01-17", bio: "Conductor de la línea de la costa. Sabía el nombre de todos los pasajeros y de casi todos sus perros.", moments: [["work", "1963", "Conductor de la línea de la costa"]] },
  julio: { name: ["Julio", "Arce Peña"], born: "1946-05-23", moments: [["work", "1969", "Afinador de pianos"]] },
  ignacio: { name: ["Ignacio", "Montero Pardo"], born: "1958-07-07", bornIn: "Puerto Blanco",
    bio: "Heredó las herramientas de su padre y las usa los sábados. El resto de la semana fue ingeniero de puertos, que según él es lo mismo pero con más papeles.",
    moments: [["education", "1981", "Ingeniero de puertos", "El primero de la familia en ir a la universidad."], ["work", "1996", "Dirige la obra del dique nuevo", "Puso el nombre de su padre en una piedra que no se ve.", "Puerto Blanco"], ["other", "2021", "Restaura la barca Vicenta", "Tres veranos de trabajo con Hugo."]] },
  amelia: { name: ["Amelia", "Roca Font"], born: "1955-11-26", bornIn: "Olmeda", bio: "Médica de pueblo, senderista y pésima perdedora al dominó. Fue ella quien propuso adoptar a Naomi, y quien aprendió a peinarla con un libro abierto en el lavabo.", moments: [["education", "1979", "Se gradúa en Medicina"], ["work", "1983", "Consultorio de Olmeda", "Pasaba visita también los domingos.", "Olmeda"], ["other", "2015-06", "Cruza los Pirineos a pie", "Cuarenta y dos días."]] },

  alvaro: { name: ["Álvaro", "Castell Montero"], born: "1968-12-04", bio: "Abogado entre semana, cocinero los domingos. Aprendió a limpiar pescado antes que a montar en bicicleta.", moments: [["education", "1992", "Se licencia en Derecho"], ["work", "2003", "Abre su propio despacho"]] },
  beatriz: { name: ["Beatriz", "Olmo Sanz"], born: "1970-03-02" },
  irene: { name: ["Irene", "Duarte Pons"], born: "1980-10-18", moments: [["work", "2007", "Primera exposición de fotografía"]] },
  marina: { name: ["Marina", "Castell Montero"], born: "1971-05-29", bornIn: "Puerto Blanco",
    bio: "Bióloga marina, con el nombre ya puesto. Se fue a Gotemburgo para seis meses y se quedó casi treinta años.\n\nHa buscado a su tío abuelo Andrés en los archivos de tres puertos del norte. Sigue buscando.",
    moments: [["move", "1997-01", "Se muda a Gotemburgo", "Para una beca de seis meses.", "Gotemburgo"], ["work", "2005", "Dirige el laboratorio de arrecifes"], ["other", "2016", "El archivo de Bergen", "Encontró una lista de tripulantes con una A. Montero. No está segura de que sea él.", "Bergen"]] },
  teo: { name: ["Teo", "Lindgren"], born: "1969-08-08", bornIn: "Gotemburgo", moments: [["work", "1995", "Carpintero de ribera", "Joaquín habría querido conocerlo."]] },
  hugo: { name: ["Hugo", "Montero Roca"], born: "1985-01-15", bio: "Programador. Digitalizó las 592 cartas de Matilde, una por una, durante el invierno de 2020.", moments: [["education", "2008", "Ingeniero informático"], ["other", "2020", "Digitaliza las cartas de Matilde"]] },
  lara: { name: ["Lara", "Quintana Vidal"], born: "1989-09-09", moments: [["work", "2014", "Arquitecta"]] },
  clara: { name: ["Clara", "Montero Roca"], born: "1988-06-21", bornIn: "Olmeda",
    bio: "Actriz de teatro y la que hace reír en los entierros. Montó una obra con las cartas de Matilde: se llamó «Primer domingo» y estuvo dos años de gira.",
    moments: [["education", "2010", "Escuela de Arte Dramático"], ["work", "2022-10-07", "Estrena «Primer domingo»", "Pilar fue a las cuatro primeras funciones."]] },
  samuel: { name: ["Samuel", "Ferrer Gil"], born: "1986-04-12", moments: [["work", "2011", "Luthier", "También arregla acordeones."]] },
  naomi: { name: ["Naomi", "Montero Roca"], born: "1990-02-27",
    bio: "Llegó a la familia con cuatro años y una muñeca sin zapatos. La muñeca sigue en su despacho.\n\nEs jueza de familia. Dice que no hay casualidades, pero sí hay buenos ejemplos.",
    moments: [["other", "1994-05-13", "Llega a casa", "Ignacio y Amelia la celebran cada año como un segundo cumpleaños.", "Olmeda"], ["education", "2013", "Se licencia en Derecho"], ["work", "2019", "Jueza de familia"]] },
  julia: { name: ["Julia", "Navas Costa"], born: "1991-12-20", moments: [["work", "2016", "Veterinaria"]] },

  diego: { name: ["Diego", "Castell Olmo"], born: "1998-03-25", moments: [["education", "2021", "Se gradúa en Enfermería"], ["other", "2025", "Nace Noa", "La primera de la sexta generación."]] },
  alba: { name: ["Alba", "Moreno Rey"], born: "1999-07-03" },
  bruno: { name: ["Bruno", "Castell Olmo"], born: "2001-11-11", bio: "Músico. Aprendió a tocar con el acordeón de Andrés, que llevaba setenta años en un armario.", moments: [["other", "2018", "Encuentra el acordeón de Andrés", "Samuel lo dejó como nuevo."], ["work", "2024", "Primer disco"]] },
  vega: { name: ["Vega", "Castell Duarte"], born: "2014-05-16" },
  freja: { name: ["Freja", "Lindgren Castell"], born: "1999-04-30", bornIn: "Gotemburgo", moments: [["education", "2023", "Máster en Oceanografía", "Como su madre, aunque ella dice que es casualidad."]] },
  nils: { name: ["Nils", "Lindgren Castell"], born: "2002-08-19", bornIn: "Gotemburgo" },
  astrid: { name: ["Astrid", "Lindgren Castell"], born: "2006-01-08", bornIn: "Gotemburgo", moments: [["move", "2024-09", "Se muda a Puerto Blanco", "Vive con Pilar mientras estudia.", "Puerto Blanco"]] },
  olivia: { name: ["Olivia", "Ferrer Montero"], born: "2018-10-02" },
  martin: { name: ["Martín", "Ferrer Montero"], born: "2021-03-14" },
  emma: { name: ["Emma", "Montero Quintana"], born: "2022-06-24" },
  noa: { name: ["Noa", "Castell Moreno"], born: "2025-09-01", bornIn: "Puerto Blanco" },
};

const couples: [a: string, b: string, kind: "marriage" | "union" | "partnership", start: string, end: string, children: string[], place?: string][] = [
  ["baltasar", "remedios", "marriage", "1915-05-08", "1951", ["joaquin", "matilde", "andres"], "Puerto Blanco"],
  ["eusebio", "carmen", "marriage", "~1919", "", ["vicenta"]],
  ["joaquin", "vicenta", "marriage", "1943-06-12", "1994", ["pilar", "consuelo", "ignacio"], "Puerto Blanco"],
  ["pilar", "ramon", "marriage", "1966-10-01", "1988", ["alvaro", "marina"], "Puerto Blanco"],
  ["pilar", "julio", "partnership", "1995", "", []],
  ["ignacio", "amelia", "marriage", "1984-04-28", "", ["hugo", "clara", "naomi"], "Olmeda"],
  ["alvaro", "beatriz", "marriage", "1996-09-14", "2009", ["diego", "bruno"]],
  ["alvaro", "irene", "union", "2012", "", ["vega"]],
  ["marina", "teo", "marriage", "1998-07-18", "", ["freja", "nils", "astrid"], "Gotemburgo"],
  ["hugo", "lara", "marriage", "2019-05-25", "", ["emma"]],
  ["clara", "samuel", "union", "~2016", "", ["olivia", "martin"]],
  ["naomi", "julia", "marriage", "2022-09-10", "", [], "Puerto Blanco"],
  ["diego", "alba", "partnership", "2022", "", ["noa"]],
];
const adopted = new Set(["naomi"]);

const stories: { title: string; date: string; people: string[]; body: string[] }[] = [
  { title: "La última postal de Andrés", date: "2026-11-30", people: ["andres", "remedios", "marina"], body: [
    "La postal es de un puerto nevado y tiene una esquina mordida por el agua. Está fechada en Bergen, en febrero de 1948. Dice: «Aquí la nieve no se acaba nunca. Vuelvo para la fiesta de agosto.»",
    "En agosto, Remedios planchó su camisa blanca y la dejó en una silla. Estuvo allí hasta octubre.",
    "Preguntaron en la naviera, en el consulado y a cada marinero que pasó por la lonja. Alguien creía haberlo visto en Hull. Otro juraba que se había casado en Noruega. Remedios escuchaba las dos versiones con la misma cara y, al llegar a casa, ponía un plato de más.",
    "En 2016, Marina encontró en el archivo de Bergen una lista de tripulantes con una «A. Montero». La edad no coincide por dos años. Puede ser un error del escribiente o puede ser otra persona. En la familia hemos decidido no elegir: aquí está lo que sabemos, y aquí lo que no.",
  ] },
  { title: "Un domingo de cada mes", date: "2026-10-04", people: ["matilde", "joaquin", "hugo", "clara"], body: [
    "Matilde escribió a su hermano Joaquín el primer domingo de cada mes, desde 1950 hasta 1994. Después siguió escribiendo a Vicenta. Son 592 cartas y ninguna empieza por «espero que estés bien», porque decía que eso era perder una línea.",
    "Contaba cosas pequeñas: el precio de las naranjas, una vecina que cantaba tangos mal, la primera vez que votó. Solo una vez escribió que se arrepentía, y a la carta siguiente pidió que quemaran la anterior. Joaquín no la quemó. La guardó aparte, con una nota: «Pidió que no se leyera.» No la hemos leído.",
    "Hugo las digitalizó todas en el invierno de 2020. Clara leyó una en voz alta durante una cena y se hizo un silencio raro. De ahí salió la obra.",
  ] },
  { title: "El arroz de Vicenta", date: "2026-08-15", people: ["vicenta", "pilar", "alvaro"], body: [
    "La receta dice «arroz, el que haga falta». Pilar asegura que es una medida exacta.",
    "El caldo se hace con cabracho, dos tomates maduros y la cabeza de lo que haya. No se remueve. Si alguien remueve, se le recuerda durante años: a Álvaro todavía le pasa, por el verano de 1983.",
    "Se come fuera, bajo la parra, y no se sirve hasta que se sienta el último. Vicenta empezaba siempre por los niños y terminaba por ella, que se quedaba con lo pegado del fondo. Tardamos mucho en entender que eso era lo mejor.",
  ] },
  { title: "El día que llegó Naomi", date: "2026-05-13", people: ["naomi", "ignacio", "amelia", "hugo", "clara"], body: [
    "Trece de mayo de 1994. Llovía y el coche se caló dos veces. Hugo, que tenía nueve años, había hecho un cartel que decía BIENBENIDA. Clara le dijo que estaba mal escrito y él contestó que ella también.",
    "Naomi no habló en toda la tarde. Se sentó en la escalera con su muñeca y miró cómo discutíamos. Por la noche, cuando Amelia fue a apagar la luz, preguntó si al día siguiente también íbamos a estar.",
    "Cada año, ese día, cenamos en la escalera.",
  ] },
  { title: "La barca", date: "2026-03-22", people: ["joaquin", "vicenta", "ignacio", "hugo", "teo"], body: [
    "Joaquín la construyó en 1955 con roble que había comprado para toneles. Tardó once meses y le puso el nombre de su mujer. Vicenta dijo que era la primera vez que le regalaban algo que hacía agua.",
    "Pasó veinte años tapada con una lona. Ignacio y Hugo la sacaron en 2019, y durante tres veranos cambiaron tabla por tabla las que ya no servían. Teo mandó desde Gotemburgo las cuadernas nuevas, cortadas a mano, sin haber visto nunca la barca: le bastaron los dibujos de Joaquín.",
    "La botamos en agosto de 2021. Hace un poco de agua. Dicen que es así.",
  ] },
];

/** A one-page PDF with plain text, enough to try the document viewer. */
function pdf(title: string, lines: string[]) {
  const show = (text: string) => `(${text.replace(/[\\()]/g, "\\$&")}) Tj`;
  const content = `BT /F1 20 Tf 72 740 Td ${show(title)} /F1 12 Tf 0 -40 Td 18 TL ${lines.map((line) => `${show(line)} T*`).join(" ")} ET`;
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>"];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => { const at = out.length; out += `${i + 1} 0 obj\n${object}\nendobj\n`; return at; });
  const start = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
const fictional = "Documento ficticio, creado para la demostración de Arbora.";
const documents = [
  { title: "Transcripción del acta de matrimonio", type: "marriage", date: "1943-06-12", people: ["joaquin", "vicenta"], file: "matrimonio-1943.pdf", description: "Copiada del libro parroquial por Pilar.",
    lines: ["En Puerto Blanco, a doce de junio de 1943, contraen matrimonio", "Joaquín Montero Luna, tonelero, de veintiséis años,", "y Vicenta Pardo Vega, costurera, de veintidós.", "Testigos: Matilde Montero Luna y Andrés Montero Luna.", "", fictional] },
  { title: "Primera carta desde Buenos Aires", type: "letter", date: "1950-04-02", people: ["matilde", "joaquin"], file: "carta-1950-04.pdf", description: "La primera de las 592.",
    lines: ["Querido Joaquín:", "La pensión huele a naranja y a cera. Tengo una ventana y media,", "porque la otra mitad es de la vecina.", "Dile a madre que como bien. Es verdad casi todos los días.", "Matilde", "", fictional] },
] as const;

const portraits = ["pilar", "ignacio", "amelia", "alvaro", "irene", "marina", "teo", "hugo", "lara", "clara", "samuel", "naomi", "julia", "diego", "alba", "bruno", "freja", "nils", "astrid"];

async function main() {
  const url = process.env.DATABASE_URL;
  if (process.env.NODE_ENV === "production" || !url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname)) throw new Error("Esta familia de ejemplo solo se crea en una base de datos local.");
  const pool = new Pool({ connectionString: url }), db = drizzle(pool), stored: string[] = [];
  const { mediaStorage } = await import("../src/lib/media-storage");
  try {
    const [owner] = await db.select({ id: user.id }).from(user).where(eq(user.email, "demo@arbora.local")).limit(1);
    if (!owner) throw new Error("Falta la cuenta demo. Ejecuta primero pnpm db:seed.");
    const hex = createHash("sha256").update(`arbora:family:v1:${owner.id}`).digest("hex");
    const treeId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
    if ((await db.select({ id: familyTree.id }).from(familyTree).where(eq(familyTree.id, treeId))).length) {
      console.log(`La familia Montero Luna ya existe: /dashboard/trees/${treeId}\nPara crearla de nuevo, elimina antes ese árbol desde sus ajustes.`);
      return;
    }
    const ids = Object.fromEntries(Object.keys(family).map((key) => [key, randomUUID() as string]));
    const event = (key: string, type: Event["type"], date: string, title: string, description?: string, place?: string): Event => ({ treeId, personId: ids[key], type, title, ...when(date), description: description ?? null, place: place ?? null });
    const first = (key: string) => family[key].name[0];

    await db.transaction(async (tx) => {
      await tx.insert(familyTree).values({ id: treeId, ownerId: owner.id, name: "Familia Montero Luna", description: "Toneleros, costureras y un acordeón. Seis generaciones entre Puerto Blanco, Buenos Aires y Gotemburgo. Familia ficticia." });
      await tx.insert(person).values(Object.entries(family).map(([key, { name: [given, last], known, died, missing, bio }]) => ({
        id: ids[key], treeId, displayName: `${given} ${last}`, givenName: given, familyName: last, preferredName: known ?? null, biography: bio ?? null,
        lifeStatus: died ? "deceased" as const : missing ? "unknown" as const : "living" as const, whereaboutsStatus: missing ? "missing" as const : "known" as const,
      })));
      await tx.insert(personEvent).values(Object.entries(family).flatMap(([key, { born, bornIn, died, diedIn, moments = [] }]) => [
        event(key, "birth", born, "Nacimiento", undefined, bornIn), ...(died ? [event(key, "death", died, "Fallecimiento", undefined, diedIn)] : []),
        ...moments.map(([type, date, title, description, place]) => event(key, type, date, title, description, place)),
      ]));
      for (const [a, b, kind, start, end, children, place] of couples) {
        const [personAId, personBId] = [ids[a], ids[b]].sort(), from = when(start), to = end ? when(end) : null;
        await tx.insert(partnership).values({ treeId, personAId, personBId, kind, startYear: from.year, startMonth: from.month, startDay: from.day, startQualifier: from.qualifier, ...(to && { endYear: to.year, endMonth: to.month, endDay: to.day, endQualifier: to.qualifier }) });
        if (kind === "marriage") await tx.insert(personEvent).values([event(a, "marriage", start, `Matrimonio con ${first(b)}`, undefined, place), event(b, "marriage", start, `Matrimonio con ${first(a)}`, undefined, place)]);
        for (const child of children) await tx.insert(parentChild).values([a, b].map((parent) => ({ treeId, parentId: ids[parent], childId: ids[child], relationType: adopted.has(child) ? "adoptive" as const : "biological" as const })));
      }
      for (const { title, date, people, body } of stories) {
        const [story] = await tx.insert(familyStory).values({ treeId, authorId: owner.id, title, body: body.join("\n\n"), createdAt: new Date(`${date}T12:00:00Z`), updatedAt: new Date(`${date}T12:00:00Z`) }).returning({ id: familyStory.id });
        await tx.insert(storyPerson).values(people.map((key) => ({ treeId, storyId: story.id, personId: ids[key] })));
      }
      const attach = async (bytes: Buffer, people: string[], values: Pick<typeof media.$inferInsert, "fileName" | "mimeType" | "kind" | "description" | "title" | "documentType" | "historicalDate">, isProfile = false) => {
        const storageKey = await mediaStorage.put(treeId, bytes);
        stored.push(storageKey);
        const [file] = await tx.insert(media).values({ ...values, treeId, uploadedBy: owner.id, fileSize: bytes.length, storageKey, contentHash: createHash("sha256").update(bytes).digest("hex") }).returning({ id: media.id });
        await tx.insert(personMedia).values(people.map((key) => ({ treeId, mediaId: file.id, personId: ids[key], isProfile })));
      };
      const photo = (key: string) => readFile(new URL(`./demo-portraits/family/${key}.jpg`, import.meta.url));
      for (const key of portraits) await attach(await photo(key), [key], { fileName: `${key}.jpg`, mimeType: "image/jpeg", kind: "photo", description: `Retrato de ${first(key)}` }, true);
      await attach(await photo("costa"), ["pilar", "ignacio", "marina", "astrid"], { fileName: "costa.jpg", mimeType: "image/jpeg", kind: "photo", description: "La playa de Puerto Blanco, donde acaban todos los veranos" });
      for (const { title, type, date, people, file, description, lines } of documents) {
        await attach(pdf(title, [...lines]), [...people], { fileName: file, mimeType: "application/pdf", kind: "document", title, documentType: type, historicalDate: date, description });
      }
    });
    console.log(`Familia Montero Luna creada: ${Object.keys(family).length} personas, ${couples.length} parejas, ${stories.length} historias, ${portraits.length + 1} fotos y ${documents.length} documentos.\n/dashboard/trees/${treeId}`);
  } catch (error) {
    await Promise.all(stored.map((key) => mediaStorage.remove(key).catch(() => {})));
    throw error;
  } finally { await pool.end(); }
}

main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
