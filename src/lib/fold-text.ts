export function foldText(value: string) {
  return value.slice(0, 100).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

/** What a search looks in: the name on the card first, then the given, family and preferred names. */
export function searchableName(person: { displayName: string; otherNames?: string | null }) {
  return person.otherNames ? `${foldText(person.displayName)} ${foldText(person.otherNames)}` : foldText(person.displayName);
}
