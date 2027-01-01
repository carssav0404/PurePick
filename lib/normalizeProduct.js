const toNumOrNull = (val) => {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
};

function normalizeProduct(doc) {
  const text = (v) => v ?? '';
  return {
    id: Number(doc.id),
    b: text(doc.b),
    n: text(doc.n),
    c: text(doc.c),
    s: text(doc.s),
    p: toNumOrNull(doc.p),
    e: text(doc.e),
    eco: text(doc.eco),
    st: text(doc.st),
    su: toNumOrNull(doc.su),
    ca: toNumOrNull(doc.ca),
    ing: text(doc.ing),
    halal: text(doc.halal),
    halalExpiry: text(doc.halalExpiry),
    aisle: text(doc.aisle),
    kcal: toNumOrNull(doc.kcal),
    pro: toNumOrNull(doc.pro),
    fat: toNumOrNull(doc.fat),
    na: toNumOrNull(doc.na),
    company: text(doc.company),
    origin: text(doc.origin),
    made: text(doc.made),
    umkm: doc.umkm === true,
    source: text(doc.source),
    img: text(doc.img),
    lactose: typeof doc.lactose === 'boolean' ? doc.lactose : null,
  };
}

module.exports = { normalizeProduct };