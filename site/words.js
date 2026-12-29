// The words a figure can be described with. The model picks from these lists; anything else is dropped.

export const BODIES = ['person', 'snowman', 'penguin', 'bear', 'gingerbread', 'reindeer'];
export const HATS = ['none', 'santa', 'elf', 'beanie', 'tophat', 'cowboy', 'chef', 'crown', 'antlers', 'earmuffs', 'cap', 'party', 'hardhat', 'nurse', 'graduate'];
export const HAIRSTYLES = ['bald', 'short', 'curly', 'long', 'bob', 'bun', 'pigtails'];
export const HAIRCOLOURS = ['black', 'brown', 'blond', 'red', 'grey', 'white'];
export const SKINS = ['pale', 'light', 'olive', 'tan', 'brown', 'dark'];
export const COLOURS = ['red', 'darkred', 'orange', 'yellow', 'gold', 'green', 'darkgreen', 'mint', 'teal', 'sky', 'blue', 'navy', 'purple', 'pink', 'hotpink', 'brown', 'cream', 'white', 'silver', 'grey', 'black'];
export const PATTERNS = ['plain', 'stripes', 'dots', 'plaid', 'zigzag', 'hearts', 'snowflakes', 'candy'];
export const PROPS = {
  printer: 'printer print scanner ink fax', phone: 'call phone ring text voicemail facetime', book: 'book novel read library essay thesis chapter', guitar: 'guitar song music band ukulele violin instrument lesson', piano: 'piano keyboard organ recital concert',
  ladder: 'ladder gutter gutters roof attic', lamp: 'lamp fixture wiring', pie: 'pie tart quiche', cake: 'cake birthday bake cupcake cupcakes cookies dessert', casserole: 'casserole dinner cook lasagna food meal potluck recipe soup', turkey: 'turkey chicken roast ham thanksgiving barbecue bbq', plant: 'plant plants garden water weeds tree mow lawn grass yard rake leaves hedge', flowers: 'flowers flower bouquet roses grave',
  camera: 'camera video film shoot', photo: 'photo photos picture pictures album frame portrait', letter: 'letter recommendation reference write mail email reply note card form application invitation', parcel: 'parcel package gift present send ship return post delivery', money: 'money pay loan owe owed debt bucks dollars rent invoice', key: 'key keys spare house-sit housesit', car: 'car drive ride airport pick lift brakes oil', bicycle: 'bike bicycle cycling',
  hammer: 'fix hammer repair build install assemble tools sink tap faucet fence deck', roller: 'paint wall room decorate wallpaper', shelf: 'shelf shelves bookcase ikea cabinet wardrobe garage', couch: 'couch sofa furniture move moving carry visit stay', fish: 'fish fishing lake aquarium', dog: 'dog puppy walk vet', cat: 'cat kitten litter feed', ball: 'ball soccer football game match practice coach tennis basketball play', suitcase: 'suitcase trip travel pack packing holiday vacation', plane: 'plane flight fly', tent: 'tent camping camp hike', tooth: 'tooth dentist teeth doctor appointment checkup',
  heart: 'heart love sorry apologize apology date anniversary wedding', bottle: 'bottle wine drink drinks beer', mug: 'coffee tea mug catch lunch breakfast', pizza: 'pizza takeout', shovel: 'shovel snow driveway dig', laptop: 'laptop computer wifi password website spreadsheet report slides code review feedback deck', bulb: 'bulb bulbs idea electric', clock: 'clock early late wake alarm watch', ticket: 'ticket tickets show movie museum theater cinema', boat: 'boat sail kayak canoe', bed: 'bed sleep babysit crib nursery', star: 'star school pageant',
};

const pick = (list, v) => (list.includes(v) ? v : undefined);

// Keeps what can be sewn, forgets the rest
export function sewable(d = {}) {
  const out = {
    body: pick(BODIES, d.body) ?? 'person', colour: pick(COLOURS, d.colour ?? d.color) ?? 'red', second: pick(COLOURS, d.second) ?? 'white', pattern: pick(PATTERNS, d.pattern) ?? 'plain',
    prop: Object.hasOwn(PROPS, String(d.prop)) ? d.prop : 'parcel', hat: pick(HATS, d.hat) ?? 'none', hair: pick(HAIRSTYLES, d.hair) ?? 'short', hairColour: pick(HAIRCOLOURS, d.hairColour ?? d.haircolour ?? d.hairColor) ?? 'brown', skin: pick(SKINS, d.skin) ?? 'light',
    trousers: pick(COLOURS, d.trousers) ?? 'navy', brows: pick(['plain', 'worried', 'stern', 'up'], d.brows) ?? 'plain',
  };
  for (const k of ['glasses', 'moustache', 'beard', 'lips', 'stout', 'skirt']) if (d[k] === true) out[k] = true;
  if (out.second === out.colour) out.second = out.colour === 'white' ? 'red' : 'white';
  return out;
}
