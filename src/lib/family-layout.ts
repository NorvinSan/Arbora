// A small layered layout made for families: one row per generation, partners and co-parents side by
// side, one line per family. Deterministic (ids and birth years only), so renaming never moves a card.

import { push } from "@/lib/multimap";

export type LayoutLink = { parentId: string; childId: string; relationType: "biological" | "adoptive" | "other" };
export type LayoutPair = { personAId: string; personBId: string };
export type Point = [x: number, y: number];
type LayoutInput = {
  people: { id: string; birthYear?: number | null }[]; parents: LayoutLink[]; partners: LayoutPair[];
  card: { width: number; height: number; partnerGap: number };
};

const SIBLING_GAP = 32, FAMILY_GAP = 56, LANE = 28, LANE_GAP = 20, COMPONENT_GAP = 96;
const TRACK = 14, ARC_TRACK = 12, ROW_GAP = 92;

/** `parents` holds the couple drawn as one, or the single parent; `offset` is where its line leaves the group. */
type Family = { group: number; parents: number[]; type: LayoutLink["relationType"]; children: number[]; offset: number; arc: number };
/** A line between two consecutive rows. Long lines pass through lanes: empty slots in the rows between. */
type Line = { from: number; fromOffset: number; to: number; toOffset: number; family: number };
type Item = { group: number; row: number; width: number };

export function layoutFamily({ people, parents, partners, card }: LayoutInput) {
  const step = card.width + card.partnerGap;
  const order = [...people].sort((a, b) => (a.birthYear ?? 9999) - (b.birthYear ?? 9999) || (a.id < b.id ? -1 : 1));
  const index = new Map(order.map((person, i) => [person.id, i]));
  const links = parents.map((link) => ({ parent: index.get(link.parentId)!, child: index.get(link.childId)!, type: link.relationType }));
  const couples = new Map(partners.map((pair): [string, [number, number]] => {
    const [a, b] = [index.get(pair.personAId)!, index.get(pair.personBId)!];
    return [key2(a, b), a < b ? [a, b] : [b, a]];
  }));
  const partnerPairs = [...couples.values()], partnerKeys = new Set(couples.keys());

  // Parents of the same child stand together even when nobody recorded them as a couple.
  const parentsOf = new Map<string, number[]>();
  for (const { parent, child, type } of links) push(parentsOf, `${child}:${type}`, parent);
  const together = new Map(couples);
  for (const list of parentsOf.values()) {
    list.sort((a, b) => a - b);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) together.set(`${list[i]}:${list[j]}`, [list[i], list[j]]);
  }
  const groupOf = groupPeople(order.length, [...together.values()], links);

  const groups: number[][] = [];
  groupOf.forEach((group, person) => { (groups[group] ??= []).push(person); });
  const neighbours = new Map<number, number[]>();
  for (const partnersFirst of [true, false]) for (const [key, [a, b]] of together) {
    if (partnerKeys.has(key) !== partnersFirst || groupOf[a] !== groupOf[b]) continue;
    push(neighbours, a, b); push(neighbours, b, a);
  }
  const seat = new Int32Array(order.length);
  groups.forEach((members, group) => { groups[group] = seatMembers(members, neighbours); groups[group].forEach((person, i) => { seat[person] = i; }); });
  const widthOf = (group: number) => groups[group].length * step - card.partnerGap;
  const centre = (person: number) => seat[person] * step + card.width / 2;

  const families = buildFamilies();
  const rows = assignRows(groups.length, families.flatMap((family) => family.children.map((child): [number, number] => [family.group, groupOf[child]])));

  // Items are groups first (same index) and then the lanes of lines that skip rows.
  const items: Item[] = groups.map((_, group) => ({ group, row: rows[group], width: widthOf(group) }));
  const lines: Line[] = [];
  const chains = new Map<string, number[]>(); // family:child -> lanes, top to bottom
  const odd: { family: Family; child: number }[] = [];
  families.forEach((family, f) => family.children.forEach((child) => {
    const target = groupOf[child], span = rows[target] - rows[family.group];
    if (span < 1) { odd.push({ family, child }); return; } // Contradictory data: drawn, but never shapes the tree.
    let from = family.group, fromOffset = family.offset;
    const lanes: number[] = [];
    for (let row = rows[family.group] + 1; row < rows[target]; row++) {
      const lane = items.push({ group: -1, row, width: LANE }) - 1;
      lines.push({ from, fromOffset, to: lane, toOffset: LANE / 2, family: f });
      lanes.push(lane); from = lane; fromOffset = LANE / 2;
    }
    lines.push({ from, fromOffset, to: target, toOffset: centre(child), family: f });
    if (lanes.length) chains.set(`${f}:${child}`, lanes);
  }));

  const up: Line[][] = items.map(() => []), down: Line[][] = items.map(() => []);
  for (const line of lines) { up[line.to].push(line); down[line.from].push(line); }

  const components = splitComponents(items.length, lines);
  const x = new Float64Array(items.length), y = new Float64Array(items.length);
  const parts: { x: number; y: number; width: number; height: number; items: number[]; bus: Map<string, number>; port: Map<string, number> }[] = [];
  const mirrored = new Uint8Array(groups.length);
  for (const component of components) {
    // A cycle in the data can leave part of a family without its first rows.
    const first = component.reduce((least, item) => Math.min(least, items[item].row), Infinity);
    for (const item of component) items[item].row -= first;
    const layers: number[][] = [];
    for (const item of orderItems(component, items, up, down)) (layers[items[item].row] ??= []).push(item);
    reduceCrossings(layers, items, up, down, mirror);
    placeItems(layers, items, up, down, x);
    parts.push(finishComponent(component, layers));
  }
  packComponents(parts);

  const position = new Map<string, { x: number; y: number }>();
  const itemX = new Float64Array(items.length), itemY = new Float64Array(items.length);
  for (const part of parts) for (const item of part.items) { itemX[item] = x[item] + part.x; itemY[item] = y[item] + part.y; }
  order.forEach((person, i) => position.set(person.id, { x: itemX[groupOf[i]] + seat[i] * step, y: itemY[groupOf[i]] }));

  return { position, ...routes() };

  function buildFamilies() {
    const result = new Map<string, Family>();
    const arcs = new Map<number, [number, number][]>();
    for (const [a, b] of partnerPairs) if (groupOf[a] === groupOf[b] && Math.abs(seat[a] - seat[b]) > 1) push(arcs, groupOf[a], [a, b]);
    for (const list of arcs.values()) list.sort((p, q) => Math.abs(seat[p[0]] - seat[p[1]]) - Math.abs(seat[q[0]] - seat[q[1]]));
    for (const [key, list] of parentsOf) {
      const separator = key.indexOf(":");
      const child = Number(key.slice(0, separator)), type = key.slice(separator + 1) as Family["type"];
      const left = [...list];
      while (left.length) {
        const couple = pickCouple(left);
        for (const person of couple) left.splice(left.indexOf(person), 1);
        const id = `${couple.join("+")}:${type}`;
        const family = result.get(id);
        if (family) { family.children.push(child); continue; }
        const [a, b] = couple;
        const arc = b === undefined || Math.abs(seat[a] - seat[b]) === 1 ? -1 : arcs.get(groupOf[a])!.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a));
        let offset = centre(a);
        if (b !== undefined) {
          // A distant partner's children leave from the gap beside that partner, under the row.
          const hub = (neighbours.get(a)?.length ?? 0) >= (neighbours.get(b)?.length ?? 0) ? a : b, far = hub === a ? b : a;
          const gap = arc < 0 ? Math.min(seat[a], seat[b]) : seat[far] > seat[hub] ? seat[far] - 1 : seat[far];
          offset = (gap + 1) * step - card.partnerGap / 2;
        }
        result.set(id, { group: groupOf[a], parents: couple, type, children: [child], offset, arc });
      }
    }
    // Families leaving from the same point (biological and adoptive children of one couple) get their own trunk.
    const rank = { biological: 0, other: 1, adoptive: 2 };
    const list = [...result.values()].sort((a, b) => a.group - b.group || rank[a.type] - rank[b.type] || a.arc - b.arc || a.parents[0] - b.parents[0]);
    const taken = new Map<string, number>();
    for (const family of list) {
      const key = `${family.group}:${family.offset}`, used = taken.get(key) ?? 0;
      taken.set(key, used + 1);
      family.offset += Math.ceil(used / 2) * 12 * (used % 2 ? 1 : -1);
      family.children.sort((a, b) => a - b);
    }
    return list;
  }

  function pickCouple(list: number[]) {
    for (const partnered of [true, false]) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [a, b] = [list[i], list[j]];
      if (groupOf[a] !== groupOf[b]) continue;
      if (partnered ? partnerKeys.has(`${a}:${b}`) : Math.abs(seat[a] - seat[b]) === 1) return [a, b];
    }
    return [list[0]];
  }

  function mirror(group: number) {
    const width = items[group].width;
    groups[group].reverse().forEach((person, i) => { seat[person] = i; });
    for (const line of up[group]) line.toOffset = width - line.toOffset;
    for (const line of down[group]) line.fromOffset = width - line.fromOffset;
    mirrored[group] ^= 1;
  }

  function familyOffset(family: Family) { return mirrored[family.group] ? items[family.group].width - family.offset : family.offset; }

  /** With every x known: gives each family its own horizontal track and sizes the gaps between rows to fit them. */
  function finishComponent(component: number[], layers: number[][]) {
    const left = Math.min(...layers.map((layer) => x[layer[0]]));
    for (const item of component) x[item] -= left;
    const width = Math.max(...layers.map((layer) => x[layer.at(-1)!] + items[layer.at(-1)!].width));
    const bus = new Map<string, number>(); // family or lane source + row -> y of its horizontal
    const port = new Map<string, number>(); // family:child -> x where the line enters the card
    for (const item of component) if (items[item].group >= 0) {
      const byChild = new Map<number, Line[]>();
      for (const line of up[item]) push(byChild, childOf(line), line);
      for (const [child, list] of byChild) {
        // Two sets of parents (birth and adoption) arrive side by side, in the order they come from.
        list.sort((a, b) => x[a.from] + a.fromOffset - x[b.from] - b.fromOffset);
        list.forEach((line, i) => port.set(`${line.family}:${child}`, x[item] + line.toOffset + (i - (list.length - 1) / 2) * 18));
      }
    }
    let top = 0;
    layers.forEach((layer, row) => {
      for (const item of layer) y[item] = top;
      let arcs = 0;
      const buses = new Map<string, { key: string; from: number; low: number; high: number; drops: number[] }>();
      for (const item of layer) {
        if (items[item].group >= 0) arcs = Math.max(arcs, arcCount(items[item].group));
        for (const line of down[item]) {
          const key = `${line.family}:${line.from}`, from = x[item] + line.fromOffset;
          const to = items[line.to].group < 0 ? x[line.to] + line.toOffset : port.get(`${line.family}:${childOf(line)}`)!;
          const entry = buses.get(key) ?? { key, from, low: from, high: from, drops: [] };
          entry.low = Math.min(entry.low, to); entry.high = Math.max(entry.high, to); entry.drops.push(to);
          buses.set(key, entry);
        }
      }
      const { track, count } = assignTracks([...buses.values()]);
      const arcSpace = arcs ? 6 + arcs * ARC_TRACK : 0;
      const gap = Math.max(ROW_GAP, 64 + (count - 1) * TRACK) + arcSpace;
      const first = top + card.height + arcSpace + (gap - arcSpace - (count - 1) * TRACK) / 2;
      for (const [key, at] of track) bus.set(key, first + at * TRACK);
      top += card.height + (row < layers.length - 1 ? gap : arcSpace);
    });
    return { x: 0, y: 0, width, height: top, items: component, bus, port };
  }

  function childOf(line: Line) { return groups[line.to][Math.round((line.toOffset - card.width / 2) / step)]; }

  function arcCount(group: number) {
    let count = 0;
    for (const person of groups[group]) for (const other of neighbours.get(person) ?? []) if (other > person && Math.abs(seat[person] - seat[other]) > 1 && partnerKeys.has(`${person}:${other}`)) count++;
    return count;
  }

  function routes() {
    const parentRoutes = new Map<string, Point[]>(), partnerRoutes = new Map<string, { points: Point[]; arc: boolean; left: string }>();
    const partOf = new Map<number, (typeof parts)[number]>();
    for (const part of parts) for (const item of part.items) partOf.set(item, part);
    const cardX = (person: number) => itemX[groupOf[person]] + seat[person] * step;
    const cardY = (person: number) => itemY[groupOf[person]];
    const arcLevel = new Map<string, number>(), arcsIn = new Map<number, number>();
    const far = partnerPairs.filter(([a, b]) => groupOf[a] === groupOf[b] && Math.abs(seat[a] - seat[b]) > 1)
      .sort((p, q) => Math.abs(seat[p[0]] - seat[p[1]]) - Math.abs(seat[q[0]] - seat[q[1]]));
    for (const [a, b] of far) { const level = arcsIn.get(groupOf[a]) ?? 0; arcsIn.set(groupOf[a], level + 1); arcLevel.set(`${a}:${b}`, level); }
    const arcY = (a: number, b: number) => cardY(a) + card.height + 12 + arcLevel.get(a < b ? `${a}:${b}` : `${b}:${a}`)! * ARC_TRACK;

    for (const [a, b] of partnerPairs) {
      const [l, r] = cardX(a) < cardX(b) ? [a, b] : [b, a];
      const key = `${order[a].id}:${order[b].id}`, middle = card.height / 2, id = order[l].id;
      if (groupOf[a] !== groupOf[b]) { // Partners of different generations cannot share a row.
        const from: Point = [cardX(l) + card.width, cardY(l) + middle], to: Point = [cardX(r), cardY(r) + middle], turn = Math.max(from[0] + 14, (from[0] + to[0]) / 2);
        partnerRoutes.set(key, { arc: true, left: id, points: [from, [turn, from[1]], [turn, to[1]], to] });
      } else if (seat[r] - seat[l] === 1) {
        partnerRoutes.set(key, { arc: false, left: id, points: [[cardX(l) + card.width, cardY(l) + middle], [cardX(r), cardY(r) + middle]] });
      } else {
        const level = arcY(a, b), bottom = cardY(a) + card.height, spread = 26 + arcLevel.get(key2(a, b))! * 8;
        partnerRoutes.set(key, { arc: true, left: id, points: [[cardX(l) + card.width / 2 + spread, bottom], [cardX(l) + card.width / 2 + spread, level], [cardX(r) + card.width / 2 - spread, level], [cardX(r) + card.width / 2 - spread, bottom]] });
      }
    }
    families.forEach((family, f) => {
      const [a, b] = family.parents, part = partOf.get(family.group)!;
      const startX = itemX[family.group] + familyOffset(family);
      const couple = b !== undefined && partnerKeys.has(key2(a, b));
      const startY = b === undefined ? cardY(a) + card.height : family.arc >= 0 ? arcY(a, b) : cardY(a) + card.height / 2;
      for (const child of family.children) {
        if (rows[groupOf[child]] <= rows[family.group]) continue;
        const trunk: Point[] = [[startX, startY]];
        let source = family.group;
        for (const lane of chains.get(`${f}:${child}`) ?? []) {
          const level = part.bus.get(`${f}:${source}`)! + part.y, laneX = itemX[lane] + LANE / 2;
          trunk.push([trunk.at(-1)![0], level], [laneX, level]);
          source = lane;
        }
        const level = part.bus.get(`${f}:${source}`)! + part.y, enter = part.port.get(`${f}:${child}`)! + part.x;
        trunk.push([trunk.at(-1)![0], level], [enter, level], [enter, cardY(child)]);
        for (const parent of family.parents) {
          // Co-parents without a recorded relationship are joined by the children's line itself.
          const own: Point[] = b === undefined || couple ? [] : [[cardX(parent) + (cardX(parent) < startX ? card.width : 0), startY]];
          parentRoutes.set(`${order[parent].id}:${order[child].id}`, [...own, ...trunk]);
        }
      }
    });
    for (const { family, child } of odd) for (const parent of family.parents) {
      const from: Point = [cardX(parent) + card.width / 2, cardY(parent) + card.height], to: Point = [cardX(child) + card.width / 2, cardY(child)];
      const gutter = Math.max(cardX(parent), cardX(child)) + card.width + 16;
      parentRoutes.set(`${order[parent].id}:${order[child].id}`, [from, [from[0], from[1] + 16], [gutter, from[1] + 16], [gutter, to[1] - 16], [to[0], to[1] - 16], to]);
    }
    return { parentRoutes, partnerRoutes };
  }
}

const key2 = (a: number, b: number) => a < b ? `${a}:${b}` : `${b}:${a}`;

/**
 * Who shares a row side by side. A pair is left apart when joining it would put someone above and below
 * the same people (a grandmother who adopts her grandchild, an uncle who marries his niece).
 */
function groupPeople(size: number, pairs: [number, number][], links: { parent: number; child: number }[]) {
  const leader = new Int32Array(size);
  const root = (a: number) => { while (leader[a] !== a) { leader[a] = leader[leader[a]]; a = leader[a]; } return a; };
  const join = (list: [number, number][]) => { leader.forEach((_, i) => { leader[i] = i; }); for (const [a, b] of list) leader[root(a)] = root(b); };
  join(pairs);

  // Peel groups with nothing above, then with nothing below; what remains contains every contradiction.
  const stuck = new Uint8Array(size).fill(1);
  for (const [from, to] of [["parent", "child"], ["child", "parent"]] as const) {
    const pending = new Int32Array(size), next = new Map<number, number[]>();
    for (const link of links) {
      const a = root(link[from]), b = root(link[to]);
      if (stuck[a] && stuck[b]) { pending[b]++; push(next, a, b); }
    }
    const queue: number[] = [];
    for (let i = 0; i < size; i++) if (root(i) === i && stuck[i] && !pending[i]) queue.push(i);
    for (const group of queue) { stuck[group] = 0; for (const other of next.get(group) ?? []) if (!--pending[other]) queue.push(other); }
  }
  const apart = pairs.filter(([a]) => stuck[root(a)]);
  if (apart.length) {
    join(pairs.filter(([a]) => !stuck[root(a)]));
    const childrenOf = new Map<number, number[]>();
    for (const { parent, child } of links) push(childrenOf, parent, child);
    const members = new Map<number, number[]>();
    for (let i = 0; i < size; i++) push(members, root(i), i);
    const reaches = (start: number, goal: number) => {
      const seen = new Set([start]), stack = [start];
      while (stack.length) for (const person of members.get(stack.pop()!)!) for (const child of childrenOf.get(person) ?? []) {
        const group = root(child);
        if (group === goal) return true;
        if (!seen.has(group)) { seen.add(group); stack.push(group); }
      }
      return false;
    };
    for (const [a, b] of apart.slice(0, 400)) {
      const [from, to] = [root(a), root(b)];
      if (from === to || reaches(from, to) || reaches(to, from)) continue;
      leader[from] = to;
      members.set(to, [...members.get(to)!, ...members.get(from)!]);
    }
  }
  const number = new Map<number, number>();
  return Array.from({ length: size }, (_, i) => { const group = root(i); if (!number.has(group)) number.set(group, number.size); return number.get(group)!; });
}

/** The person with most partners in the middle, partners alternating at each side, their own other partners outwards. */
function seatMembers(members: number[], neighbours: Map<number, number[]>) {
  if (members.length < 3) return members;
  const links = (person: number) => neighbours.get(person) ?? [];
  const hub = members.reduce((best, person) => links(person).length > links(best).length ? person : best);
  const seen = new Set([hub]), sides: number[][] = [[], []];
  links(hub).forEach((partner, i) => {
    const stack = [partner];
    while (stack.length) {
      const person = stack.pop()!;
      if (seen.has(person)) continue;
      seen.add(person); sides[i % 2].push(person);
      stack.push(...links(person).filter((other) => !seen.has(other)).reverse());
    }
  });
  return [...sides[0].reverse(), hub, ...sides[1]];
}

/** One generation per link where the family allows it; contradictions push people down, never up past a parent. */
function assignRows(size: number, links: [number, number][]) {
  const above: number[][] = Array.from({ length: size }, () => []), below: number[][] = Array.from({ length: size }, () => []);
  for (const [a, b] of links) if (a !== b) { above[b].push(a); below[a].push(b); }
  const row = new Int32Array(size), seen = new Uint8Array(size), part = new Int32Array(size);
  for (let start = 0; start < size; start++) {
    if (seen[start]) continue;
    seen[start] = 1; part[start] = start;
    const queue = [start];
    for (const group of queue) for (const [list, change] of [[above[group], -1], [below[group], 1]] as const) for (const other of list) {
      if (!seen[other]) { seen[other] = 1; part[other] = start; row[other] = row[group] + change; queue.push(other); }
    }
  }
  const pending = above.map((list) => list.length), sorted: number[] = [];
  pending.forEach((count, group) => { if (!count) sorted.push(group); });
  for (const group of sorted) for (const other of below[group]) if (!--pending[other]) sorted.push(other);
  for (const group of sorted) for (const other of below[group]) row[other] = Math.max(row[other], row[group] + 1);
  for (let pass = 0; pass < 4; pass++) {
    for (let i = sorted.length - 1; i >= 0; i--) {
      const group = sorted[i];
      if (below[group].length && below[group].length >= above[group].length) row[group] = Math.max(row[group], Math.min(...below[group].map((other) => row[other])) - 1);
    }
    for (const group of sorted) if (above[group].length > below[group].length) row[group] = Math.max(...above[group].map((other) => row[other])) + 1;
  }
  const first = new Map<number, number>();
  for (let i = 0; i < size; i++) first.set(part[i], Math.min(first.get(part[i]) ?? Infinity, row[i]));
  return row.map((value, i) => value - first.get(part[i])!);
}

function splitComponents(size: number, lines: Line[]) {
  const next: number[][] = Array.from({ length: size }, () => []);
  for (const { from, to } of lines) { next[from].push(to); next[to].push(from); }
  const seen = new Uint8Array(size), result: number[][] = [];
  for (let i = 0; i < size; i++) if (!seen[i]) {
    seen[i] = 1;
    const queue = [i];
    for (const item of queue) for (const other of next[item]) if (!seen[other]) { seen[other] = 1; queue.push(other); }
    result.push(queue);
  }
  return result;
}

/** Depth first, so each branch starts out contiguous. Children who bring in another family go last. */
function orderItems(component: number[], items: Item[], up: Line[][], down: Line[][]) {
  const start = component.reduce((best, item) => items[item].row < items[best].row || (items[item].row === items[best].row && item < best) ? item : best);
  const seen = new Set<number>(), result: number[] = [], stack = [start];
  while (stack.length) {
    const item = stack.pop()!;
    if (seen.has(item)) continue;
    seen.add(item); result.push(item);
    const children = down[item].map((line) => line.to);
    const outside = (child: number) => up[child].some((line) => line.from !== item) ? 1 : 0;
    children.sort((a, b) => outside(a) - outside(b));
    stack.push(...[...children, ...up[item].map((line) => line.from)].reverse());
  }
  return result;
}

/** Barycentre sweeps plus neighbour swaps, keeping the best order seen. */
function reduceCrossings(layers: number[][], items: Item[], up: Line[][], down: Line[][], mirror: (group: number) => void) {
  const place = new Float64Array(items.length);
  const number = (layer: number[]) => layer.forEach((item, i) => { place[item] = i; });
  layers.forEach(number);
  const above = (line: Line) => place[line.from] + line.fromOffset / items[line.from].width;
  const below = (line: Line) => place[line.to] + line.toOffset / items[line.to].width;
  if (layers.length < 2) return;

  const count = () => layers.reduce((sum, layer) => sum + crossings(layer.flatMap((item) => down[item]).map((line): Point => [above(line), below(line)])), 0);
  const flip = (layer: number[]) => {
    // A couple stands on the side their own parents are on.
    for (const item of layer) if (items[item].group >= 0 && up[item].length > 1) {
      const middle = items[item].width / 2, mean = up[item].reduce((sum, line) => sum + above(line), 0) / up[item].length;
      if (up[item].reduce((sum, line) => sum + (line.toOffset - middle) * (above(line) - mean), 0) < -1e-9) mirror(item);
    }
  };
  const sweep = (layer: number[], lines: Line[][], at: (line: Line) => number) => {
    const moving = layer.filter((item) => lines[item].length);
    const weight = new Map(moving.map((item) => [item, lines[item].reduce((sum, line) => sum + at(line), 0) / lines[item].length]));
    const sorted = [...moving].sort((a, b) => weight.get(a)! - weight.get(b)! || place[a] - place[b]);
    let next = 0;
    layer.forEach((item, i) => { if (weight.has(item)) layer[i] = sorted[next++]; });
    number(layer);
  };
  const pairCost = (a: number, b: number) => { // Crossings with a before b, minus crossings with b before a.
    let cost = 0;
    for (const [lines, at] of [[up, above], [down, below]] as const) for (const p of lines[a]) for (const q of lines[b]) cost += Math.sign(at(p) - at(q));
    return cost;
  };
  const swap = () => {
    for (let pass = 0, moved = true; moved && pass < 6; pass++) {
      moved = false;
      for (const layer of layers) for (let i = 0; i + 1 < layer.length; i++) if (pairCost(layer[i], layer[i + 1]) > 0) {
        [layer[i], layer[i + 1]] = [layer[i + 1], layer[i]];
        place[layer[i]] = i; place[layer[i + 1]] = i + 1; moved = true;
      }
    }
  };
  layers.forEach(flip); swap(); layers.forEach(flip);
  let best = count(), kept = layers.map((layer) => [...layer]), stale = 0;
  for (let round = 0; best > 0 && stale < 6 && round < 24; round++) {
    if (round % 2) for (let i = layers.length - 2; i >= 0; i--) sweep(layers[i], down, below);
    else for (let i = 1; i < layers.length; i++) { sweep(layers[i], up, above); flip(layers[i]); }
    swap(); layers.forEach(flip);
    const now = count();
    if (now < best) { best = now; kept = layers.map((layer) => [...layer]); stale = 0; } else stale++;
  }
  kept.forEach((layer, i) => { layers[i] = layer; });
  layers.forEach(number); layers.forEach(flip);
}

/** Inversions, counted with a Fenwick tree. */
function crossings(lines: Point[]) {
  lines.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const rank = new Map([...new Set(lines.map((line) => line[1]))].sort((a, b) => a - b).map((value, i) => [value, i + 1]));
  const tree = new Int32Array(rank.size + 1);
  let total = 0;
  for (let i = 0; i < lines.length;) {
    let j = i;
    for (; j < lines.length && lines[j][0] === lines[i][0]; j++) {
      let before = 0;
      for (let k = rank.get(lines[j][1])!; k > 0; k -= k & -k) before += tree[k];
      total += i - before;
    }
    for (; i < j; i++) for (let k = rank.get(lines[i][1])!; k < tree.length; k += k & -k) tree[k]++;
  }
  return total;
}

/** Parents settle over the middle of their children and children under their parents, never overlapping. */
function placeItems(layers: number[][], items: Item[], up: Line[][], down: Line[][], x: Float64Array) {
  const parentsOf = (item: number) => up[item].map((line) => line.family);
  const starts = layers.map((layer) => {
    let at = 0;
    return layer.map((item, i) => {
      if (i) {
        const previous = layer[i - 1], lane = items[item].group < 0 || items[previous].group < 0;
        at += items[previous].width + (lane ? LANE_GAP : parentsOf(item).some((family) => parentsOf(previous).includes(family)) ? SIBLING_GAP : FAMILY_GAP);
      }
      x[item] = at;
      return at;
    });
  });
  const wish = new Float64Array(items.length), weight = new Float64Array(items.length);
  const settle = (row: number) => {
    // Least squares with a fixed order: merge neighbours that would overlap and move them as one block.
    const layer = layers[row], start = starts[row];
    const blocks: { sum: number; weight: number; size: number }[] = [];
    layer.forEach((item, i) => {
      const w = weight[item] || 1e-3, goal = weight[item] ? wish[item] / weight[item] : x[item];
      let block = { sum: (goal - start[i]) * w, weight: w, size: 1 };
      while (blocks.length && blocks.at(-1)!.sum / blocks.at(-1)!.weight >= block.sum / block.weight) {
        const previous = blocks.pop()!;
        block = { sum: previous.sum + block.sum, weight: previous.weight + block.weight, size: previous.size + block.size };
      }
      blocks.push(block);
    });
    let i = 0, moved = 0;
    for (const block of blocks) for (let k = 0; k < block.size; k++, i++) {
      const next = block.sum / block.weight + start[i];
      moved = Math.max(moved, Math.abs(next - x[layer[i]])); x[layer[i]] = next;
    }
    return moved;
  };
  /** Lines of one family between two rows, with the span their lower ends cover now. */
  const bundles = layers.map((layer) => {
    const byFamily = new Map<string, Line[]>();
    for (const item of layer) for (const line of down[item]) push(byFamily, `${line.family}:${line.from}`, line);
    return [...byFamily.values()];
  });
  const middle = (lines: Line[]) => {
    let low = Infinity, high = -Infinity;
    for (const line of lines) { const at = x[line.to] + line.toOffset; low = Math.min(low, at); high = Math.max(high, at); }
    return (low + high) / 2;
  };
  const clear = (row: number) => { for (const item of layers[row]) { wish[item] = 0; weight[item] = 0; } };
  const downwards = (row: number) => {
    clear(row);
    for (const line of layers[row].flatMap((item) => up[item])) { wish[line.to] += x[line.from] + line.fromOffset - line.toOffset; weight[line.to]++; }
    return settle(row);
  };
  const upwards = (row: number) => {
    clear(row);
    for (const lines of bundles[row]) { wish[lines[0].from] += middle(lines) - lines[0].fromOffset; weight[lines[0].from]++; }
    return settle(row);
  };
  const last = layers.length - 1, rounds = items.length > 6000 ? 60 : 120;
  for (let round = 0; round < rounds; round++) {
    let moved = 0;
    for (let row = 1; row <= last; row++) moved = Math.max(moved, downwards(row));
    for (let row = last - 1; row >= 0; row--) moved = Math.max(moved, upwards(row));
    if (moved < 0.5 && round > 4) break;
  }
  for (const layer of layers) for (const item of layer) x[item] = Math.round(x[item]);
}

/** Horizontals that would overlap take different tracks, and a trunk never runs over another family's drop. */
function assignTracks(buses: { key: string; from: number; low: number; high: number; drops: number[] }[]) {
  const track = new Map<string, number>(), rows: { low: number; high: number }[][] = [];
  const dropAt = new Map<number, string[]>();
  for (const bus of buses) for (const drop of bus.drops) push(dropAt, Math.round(drop / 8), bus.key);
  const byKey = new Map(buses.map((bus) => [bus.key, bus]));
  const mustFollow = new Map<string, string[]>(); // drop's family -> families whose trunk ends above it
  for (const bus of buses) for (const near of [-1, 0, 1]) for (const other of dropAt.get(Math.round(bus.from / 8) + near) ?? []) if (other !== bus.key) push(mustFollow, other, bus.key);
  const visiting = new Set<string>();
  const place = (key: string) => {
    if (track.has(key) || visiting.has(key)) return;
    visiting.add(key);
    let level = 0;
    for (const before of mustFollow.get(key) ?? []) { place(before); level = Math.max(level, (track.get(before) ?? -1) + 1); }
    const { low, high } = byKey.get(key)!;
    while (rows[level]?.some((other) => low < other.high + 10 && high > other.low - 10)) level++;
    (rows[level] ??= []).push({ low, high });
    for (let i = 0; i < level; i++) rows[i] ??= [];
    track.set(key, level);
  };
  for (const { key } of [...buses].sort((a, b) => a.low - b.low || a.high - b.high)) place(key);
  return { track, count: Math.max(1, rows.length) };
}

/** Unconnected families sit in shelves, largest first, instead of one endless line. */
function packComponents(parts: { x: number; y: number; width: number; height: number }[]) {
  const sorted = [...parts].sort((a, b) => b.width * b.height - a.width * a.height);
  const area = parts.reduce((sum, part) => sum + (part.width + COMPONENT_GAP) * (part.height + COMPONENT_GAP), 0);
  const limit = Math.max(sorted[0]?.width ?? 0, Math.sqrt(area * 1.8));
  let x = 0, y = 0, shelf = 0;
  for (const part of sorted) {
    if (x > 0 && x + part.width > limit) { x = 0; y += shelf + COMPONENT_GAP; shelf = 0; }
    part.x = x; part.y = y;
    x += part.width + COMPONENT_GAP; shelf = Math.max(shelf, part.height);
  }
}
