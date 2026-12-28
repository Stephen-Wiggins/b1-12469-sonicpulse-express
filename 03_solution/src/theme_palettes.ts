import { spec } from "./data";
export const theme = (i: number) => {
  const [name, bg, fg, a, b, c] = spec.palettes[i];
  return { name, bg, fg, a, b, c };
};
export function setTheme(i: number) {
  const p = theme(i);
  for (const [k, v] of Object.entries(p))
    document.documentElement.style.setProperty("--" + k, v);
  return p;
}
