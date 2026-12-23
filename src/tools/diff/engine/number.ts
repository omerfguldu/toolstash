/** Decimal comparison of numbers as written, so that long integers keep every digit. */

/** Beyond this gap between powers of ten two numbers are not close in any useful sense */
const REACH = 1000n;

function split(source: string) {
  const [, sign, whole, fraction = "", power = "0"] =
    /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(source)!;
  const digits = BigInt(whole! + fraction);
  return { digits: sign ? -digits : digits, power: BigInt(power!) - BigInt(fraction.length) };
}

/** A tolerance typed by hand: a plain positive decimal, with a point or a comma */
export function readTolerance(text: string): string | null {
  const value = text.trim().replace(",", ".");
  if (!value) return "";
  if (!/^\d+(\.\d+)?([eE]-?\d{1,3})?$/.test(value)) return null;
  // Nothing but zeros is no tolerance at all
  return /^[0.]+([eE]|$)/.test(value) ? "" : value;
}

/** Whether two JSON numbers differ by no more than the tolerance */
export function within(a: string, b: string, tolerance: string) {
  const [x, y, t] = [split(a), split(b), split(tolerance)];
  const powers = [x.power, y.power, t.power].sort((m, n) => (m < n ? -1 : m > n ? 1 : 0));
  if (powers[2]! - powers[0]! > REACH) return false;
  const scale = ({ digits, power }: { digits: bigint; power: bigint }) =>
    digits * 10n ** (power - powers[0]!);
  const gap = scale(x) - scale(y);
  return (gap < 0n ? -gap : gap) <= scale(t);
}
