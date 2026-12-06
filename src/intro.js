/*
 * Whether to show the first-launch intro: only on a fresh install, where nothing exists
 * beyond the starter categories (see seed in db.js). Pure, so it's easy to test.
 */

const STARTERS = ['Car', 'Home', 'Tools', 'Food', 'Hobbies'];

export function isFreshInstall({ categories, expenses, notes, inbox }) {
  if (expenses || notes || inbox) return false;
  return categories.every((c) => c.parent_id == null && STARTERS.includes(c.name));
}

export const INTRO_CARDS = [
  {
    icon: 'albums-outline',
    color: '#6d7cff',
    title: 'Spaces for everything you own',
    text: 'Car › BMW › Fuel, Home, Tools. As deep or as flat as you like. Each space holds its costs and its notes together.',
  },
  {
    icon: 'calendar-outline',
    color: '#22c55e',
    title: 'Notes and dates',
    text: 'Insurance expiry, inspections, to-dos, tyre sizes, wishlist. Dates remind you before they’re due.',
  },
  {
    icon: 'card-outline',
    color: '#f59e0b',
    title: 'Revolut payments, captured',
    text: 'Turn on notification access in Settings and payments land in the Inbox. Pick a category once; the shop is remembered.',
  },
];
