import type { Drink } from './constants';

/**
 * Draws a matcha drink as an SVG string (120×120 viewBox), so it renders the same
 * in the page, in canvas share cards and in server OG images.
 * Glass drinks are stacked colour layers clipped to a tapered glass; bowls and the
 * powder tin have their own shapes. `green` comes from the review's colour score.
 * Class names on the ice, straw and bubbles let the page animate them; images ignore them.
 */
const wrap = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${inner}</svg>`;

const LAYERS: Partial<Record<Drink, (g: string) => [number, number, string][]>> = {
  latte: (g) => [[34, 64, g], [64, 112, '#f5f0e2']],
  strawberry: (g) => [[34, 58, g], [58, 80, '#f7f1e6'], [80, 112, '#f28aa0']],
  dirty: (g) => [[34, 52, '#6b3f22'], [52, 68, '#efe6d6'], [68, 112, g]],
  coconut: (g) => [[34, 66, g], [66, 112, '#fbf8ee']],
  yuzu: (g) => [[34, 60, g], [60, 112, '#ffd45c']],
  hojicha: () => [[34, 62, '#8a5634'], [62, 112, '#eadccb']],
};

/** `id` names the clip path, so it must be unique among cups on the same page. */
export function cupSvg(drink: Drink, green = '#7fa83a', id = 'cup'): string {
  const shadow = '<ellipse cx="60" cy="112" rx="38" ry="5" fill="#3a3226" opacity=".13"/>';

  if (drink === 'usucha' || drink === 'koicha') {
    const foam = drink === 'usucha';
    return wrap(`${shadow}<path d="M12 58 Q14 108 60 108 Q106 108 108 58Z" fill="#4a3d34"/>
<path d="M60 108 Q106 108 108 58 L88 58 Q86 100 60 108Z" fill="#2a211c" opacity=".5"/>
<path d="M20 68 Q25 98 50 104" stroke="#8a7563" stroke-width="3" fill="none" stroke-linecap="round"/>
<ellipse cx="60" cy="58" rx="48" ry="12" fill="#352b25"/><ellipse cx="60" cy="59" rx="43" ry="9.5" fill="${foam ? green : '#3f6a1d'}"/>
${foam
      ? '<ellipse cx="56" cy="58" rx="30" ry="5.5" fill="#fff" opacity=".22"/><circle class="bub" cx="44" cy="58" r="1.8" fill="#fff" opacity=".5"/><circle class="bub b2" cx="66" cy="61" r="1.4" fill="#fff" opacity=".5"/><circle class="bub b3" cx="76" cy="57" r="1.2" fill="#fff" opacity=".5"/>'
      : '<ellipse cx="46" cy="57" rx="16" ry="2.6" fill="#fff" opacity=".35"/>'}`);
  }

  if (drink === 'powder') {
    return wrap(`${shadow}<rect x="28" y="30" width="64" height="80" rx="7" fill="#4f6b2a"/>
<rect x="72" y="30" width="20" height="80" rx="7" fill="#000" opacity=".18"/><rect x="33" y="34" width="5" height="72" rx="2" fill="#fff" opacity=".18"/>
<rect x="25" y="16" width="70" height="20" rx="6" fill="#6b8a3a"/><rect x="25" y="16" width="70" height="6" rx="3" fill="#fff" opacity=".22"/>
<circle cx="60" cy="72" r="19" fill="#fffdf7"/><path d="M60 58 Q72 70 60 86 Q48 70 60 58Z" fill="${green}"/><path d="M60 62 V82" stroke="#fffdf7" stroke-width="1.6"/>`);
  }

  const layers = (LAYERS[drink] ?? LAYERS.latte!)(green);
  const glass = 'M28 22 L92 22 L85 106 Q60 111 35 106Z';
  const yuzu =
    drink === 'yuzu'
      ? '<circle cx="50" cy="88" r="12" fill="#fff3b8" stroke="#f2a81d" stroke-width="3"/><path d="M50 77v22M39 88h22M42 80l16 16M58 80l-16 16" stroke="#f2a81d" stroke-width="1.3"/><circle cx="70" cy="98" r="1.6" fill="#fff" opacity=".8"/><circle cx="64" cy="76" r="1.3" fill="#fff" opacity=".8"/><circle cx="76" cy="84" r="1.1" fill="#fff" opacity=".8"/>'
      : '';
  return wrap(`${shadow}<rect class="straw" x="66" y="2" width="7" height="64" rx="3.5" fill="#f2a7b8" transform="rotate(14 69 34)"/>
<defs><clipPath id="${id}"><path d="${glass}"/></clipPath></defs>
<path d="${glass}" fill="#ffffff" opacity=".55"/>
<g clip-path="url(#${id})">${layers.map(([a, b, c]) => `<rect x="0" y="${a}" width="120" height="${b - a}" fill="${c}"/>`).join('')}${yuzu}
<rect class="ice" x="40" y="36" width="18" height="16" rx="4" fill="#fff" opacity=".5" transform="rotate(-12 49 44)"/><rect class="ice i2" x="61" y="42" width="16" height="15" rx="4" fill="#fff" opacity=".45" transform="rotate(10 69 49)"/>
<rect x="72" y="18" width="26" height="96" fill="#000" opacity=".07"/></g>
<path d="${glass}" fill="none" stroke="#6b6250" stroke-opacity=".4" stroke-width="2"/><path d="M33 28 L39 100" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".8"/>
<ellipse cx="60" cy="22" rx="32" ry="3.6" fill="#fff" opacity=".55" stroke="#6b6250" stroke-opacity=".4" stroke-width="1.5"/>`);
}

export const cupDataUrl = (drink: Drink, green?: string) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(cupSvg(drink, green));
