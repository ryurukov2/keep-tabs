/*
 * Suggested notes for common kinds of spaces. When a new space's name matches a kind
 * (a word like "car", "bmw" or "apartment"), its notes are offered once, to pick from.
 * Dated ones are added without a date: they show "Set the date" until it's filled in.
 */

const yearly = (title) => ({ type: 'dated', title, repeat_months: 12 });
const dated = (title) => ({ type: 'dated', title, repeat_months: 0 });
const plain = (title) => ({ type: 'plain', title });
const todo = (title) => ({ type: 'todo', title });

export const TEMPLATES = [
  {
    kind: 'car',
    label: 'car',
    words: ['car', 'auto', 'vehicle', 'bmw', 'audi', 'vw', 'volkswagen', 'golf', 'passat', 'skoda', 'octavia', 'toyota', 'mercedes', 'ford', 'opel', 'renault', 'peugeot', 'citroen', 'honda', 'mazda', 'kia', 'hyundai', 'tesla', 'volvo', 'fiat', 'seat', 'dacia', 'nissan'],
    notes: [yearly('Insurance expires'), yearly('Technical inspection'), yearly('Vignette'), dated('Oil change'), plain('Tyre size'), plain('VIN and registration')],
  },
  {
    kind: 'motorcycle',
    label: 'motorcycle',
    words: ['motorcycle', 'motorbike', 'moto', 'scooter', 'ducati', 'yamaha', 'kawasaki', 'suzuki', 'ktm', 'harley', 'triumph', 'aprilia', 'vespa'],
    notes: [yearly('Insurance expires'), yearly('Technical inspection'), dated('Oil change'), todo('Check chain and tension'), plain('Tyre sizes')],
  },
  {
    kind: 'home',
    label: 'home',
    words: ['home', 'house', 'apartment', 'flat', 'condo', 'cottage', 'villa'],
    notes: [yearly('Home insurance expires'), yearly('Boiler service'), yearly('Smoke alarm batteries'), plain('Wi-Fi password'), plain('Meter numbers')],
  },
  {
    kind: 'pet',
    label: 'pet',
    words: ['pet', 'dog', 'cat', 'puppy', 'kitten'],
    notes: [yearly('Vaccination'), dated('Flea and tick treatment'), plain('Vet contact'), plain('Food brand and amount')],
  },
];

/** The template for a space name, or null. Matches whole words: "My BMW" yes, "Cartoons" no. */
export function templateFor(name) {
  const words = String(name ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return TEMPLATES.find((t) => words.some((w) => t.words.includes(w))) ?? null;
}
