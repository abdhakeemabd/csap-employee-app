/** The portal only offers Casual and Sick leave (in that order), whatever else the branch has configured. */
const ORDER = [/casual/i, /sick/i];

export function onlyCasualSick<T>(list: T[], name: (t: T) => string | null | undefined): T[] {
  const rank = (t: T) => ORDER.findIndex((re) => re.test(name(t) ?? ""));
  const picked = list.filter((t) => rank(t) >= 0).sort((a, b) => rank(a) - rank(b));
  return picked.slice(0, 2);
}
