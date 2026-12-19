export const DEFAULT_GALA_COLOR = "#6A202A";
const colors: Record<string, string> = {
  bordowy: "#6A202A", bordo: "#6A202A", burgund: "#722F37", burgundowy: "#722F37",
  czerwony: "#B91C32", karmazyn: "#A51C30", karmazynowy: "#A51C30", malinowy: "#C83266",
  różowy: "#D85C91", rozowy: "#D85C91", łososiowy: "#E58A78", lososiowy: "#E58A78",
  zielony: "#267044", "butelkowa zieleń": "#006A4E", "butelkowa zielen": "#006A4E",
  "zielony butelkowy": "#006A4E", oliwkowy: "#69733C", szmaragdowy: "#00865D",
  niebieski: "#2676C9", granatowy: "#182D53", granat: "#182D53", błękitny: "#5FA9DF", blekitny: "#5FA9DF",
  turkusowy: "#198B91", fioletowy: "#7043A0", purpurowy: "#853D85",
  czarny: "#171717", biały: "#F4F1EA", bialy: "#F4F1EA", szary: "#747780",
  srebrny: "#A0A5AF", złoty: "#B58B39", zloty: "#B58B39", beżowy: "#BDA58A", bezowy: "#BDA58A",
  brązowy: "#754832", brazowy: "#754832", pomarańczowy: "#D46D24", pomaranczowy: "#D46D24",
  żółty: "#E4BC3F", zolty: "#E4BC3F", lawendowy: "#A18ACB", kremowy: "#E9DCC4",
};
function normalize(value: string) {
  return value.trim().toLocaleLowerCase("pl-PL").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l").replace(/\s+/g, " ");
}
const normalizedColors = Object.fromEntries(Object.entries(colors).map(([name, hex]) => [normalize(name), hex]));
export function resolveFavoriteColor(value: string) {
  const name = normalize(value).replace(/\s+(kolor|kolorowy)$/, "");
  const hex = Object.hasOwn(normalizedColors, name) ? normalizedColors[name] : undefined;
  return { hex: hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : DEFAULT_GALA_COLOR, recognized: Boolean(hex && /^#[0-9a-f]{6}$/i.test(hex)) };
}
export function readableInk(hex: string) {
  const channels = hex.slice(1).match(/.{2}/g)?.map(v => parseInt(v, 16) / 255) ?? [0,0,0];
  const [r,g,b] = channels.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126*r + .7152*g + .0722*b > .179 ? "#000000" : "#FFFFFF";
}
