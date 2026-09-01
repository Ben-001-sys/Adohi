import { slugify, uniqueSlug } from "../common/ids";
import { assertSpaceSlug } from "./space.rules";

export async function allocateUniqueSpaceSlug(
  taken: (slug: string) => Promise<boolean>,
  desired: string,
): Promise<string> {
  const base = slugify(desired).slice(0, 80);
  assertSpaceSlug(base);
  let candidate = base;
  let n = 2;
  while (await taken(candidate)) {
    const suffix = `-${n}`;
    candidate = `${base.slice(0, Math.max(1, 80 - suffix.length))}${suffix}`;
    n += 1;
    if (n > 500) {
      candidate = uniqueSlug(base).slice(0, 80);
      if (!(await taken(candidate))) {
        return candidate;
      }
    }
  }
  return candidate;
}
