// The only file that knows where data comes from. Now: sample data. Later: MongoDB.
// Field names match the prototype: n=name, c=category, p=price, eco=A/B/C, st=in/low/out
const sample = [
  { id: 1, n: 'Sample Oat Drink A', c: 'drinks', p: 12.5, eco: 'A', st: 'out' },
  { id: 2, n: 'Sample Oat Drink B', c: 'drinks', p: 10.9, eco: 'B', st: 'in' },
  { id: 3, n: 'Sample Oat Drink C', c: 'drinks', p: 8.9, eco: 'B', st: 'low' },
];

async function getProducts() {
  return sample;
}

module.exports = { getProducts };