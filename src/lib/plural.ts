/** "1 persona", "2.340 personas". */
export function plural(count: number, one: string, many: string) {
  return `${count.toLocaleString("es")} ${count === 1 ? one : many}`;
}
