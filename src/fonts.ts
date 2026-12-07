// The game's lettering: Fredoka (round and soft, like the vinyl toys) for everything, Luckiest
// Guy (bold comic capitals) for titles and big messages. Both are free fonts (OFL, Apache 2.0;
// licences in assets/fonts/) carried inside the game as bytes: a FontFace made from bytes needs
// no download, so the hosted page, which blocks fonts from URLs, shows them too.
import fredoka from './models/font-fredoka';
import luckiest from './models/font-luckiest';

const bytes = (b64: string): ArrayBuffer => {
  const bin = atob(b64), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
};

/** Adds both fonts to the page; until they are ready the canvas draws with the fallback fonts. */
export function loadFonts(): Promise<void> {
  try {
    const faces = [new FontFace('Fredoka', bytes(fredoka), { weight: '300 700' }), new FontFace('Luckiest Guy', bytes(luckiest))];
    for (const f of faces) document.fonts.add(f);
    return Promise.all(faces.map(f => f.load())).then(() => undefined, e => console.warn('fonts', e));
  } catch (e) { console.warn('fonts', e); return Promise.resolve(); }
}
