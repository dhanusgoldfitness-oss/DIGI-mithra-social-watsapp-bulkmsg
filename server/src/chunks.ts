/** Split long id lists: a single `.in()` with hundreds of uuids makes a URL the database gateway rejects. */
export const chunks = <T,>(a: T[], n = 100): T[][] => {
  const o: T[][] = [];
  for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n));
  return o;
};
