// Builds Sample Product
function M(id, b, n, c, s, p, e, eco, st, su, ca, ing) {
  return {
    id: id, // id 
    b: b, // brand
    n: n, // name 
    c: c, // category
    s: s, // size 
    p: p, // product
    e: e, // emoji
    eco: eco, // eco
    st: st, // stock
    su: su, // sugar
    ca: ca, //carbs
    ing: ing, // ingridients
  };
}

/** @type {Object[]} All products: samples at first, backend data after use(). */
var P = [
  M(
    1,
    "Farm Fresh",
    "Fresh Milk",
    "Dairy",
    "1L",
    7.9,
    "🥛",
    "",
    "in",
    4.7,
    4.7,
    "Fresh cow’s milk",
  ),
  M(
    2,
    "Farm Fresh",
    "Low Fat Milk",
    "Dairy",
    "1L",
    8.5,
    "🥛",
    "",
    "in",
    4.8,
    4.9,
    "Fresh low-fat milk",
  ),
  M(
    3,
    "Farm Fresh",
    "Soy Milk",
    "Dairy",
    "1L",
    6.9,
    "🫘",
    "",
    "in",
    null,
    null,
    "Check pack label",
  ),
  M(
    4,
    "Spritzer",
    "Natural Mineral Water",
    "Beverages",
    "1.5L",
    2.2,
    "💧",
    "",
    "in",
    0,
    0,
    "Natural mineral water",
  ),
  M(
    5,
    "Spritzer",
    "Sparkling Mineral Water",
    "Beverages",
    "325ml",
    2.0,
    "🫧",
    "",
    "in",
    0,
    0,
    "Carbonated mineral water",
  ),
  M(
    6,
    "Mamee",
    "Monster Noodle Snack",
    "Snacks",
    "200g",
    6.5,
    "🍜",
    "",
    "in",
    null,
    null,
    "Check pack label",
  ),
  M(
    7,
    "Julie’s",
    "Peanut Butter Sandwich",
    "Snacks",
    "360g",
    8.9,
    "🥪",
    "",
    "in",
    null,
    null,
    "Check pack label",
  ),
  M(
    8,
    "Hup Seng",
    "Cream Crackers",
    "Snacks",
    "428g",
    7.5,
    "🍘",
    "",
    "in",
    null,
    null,
    "Check pack label",
  ),
];

/** @type {Object<string,string>} Brand name to company name, for samples. */
var BR = {
  "Farm Fresh": "Farm Fresh Berhad",
  Spritzer: "Spritzer Bhd",
  Mamee: "Mamee-Double Decker",
  "Julie’s": "Perfect Food Manufacturing",
  "Hup Seng": "Hup Seng Industries",
};

// gives each p brand BR and origin Malaysia
P.forEach(function (p) {
  p.company = BR[p.b];
  p.origin = "Malaysia";
});

// turns p.e into image tag, but fallback to emoji if fails
function pic(p) {
  p.em = p.em || String(p.e || "🛒").replace(/[<>&"]/g, "");
  var src =
    p.img && /^[\w\/.:-]+$/.test(p.img)
      ? p.img
      : "images/" +
        (p.b + " " + p.n)
          .toLowerCase()
          .replace(/[’']/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") +
        ".jpg";
  p.e =
    '<img src="' +
    src +
    '" data-e="' +
    p.em +
    '" alt="" onerror="this.replaceWith(this.dataset.e)">';
}

// gives each P that is Dairy p.lactose = p.id that is not 3
P.forEach(function (p) {
  if (p.c == "Dairy") p.lactose = p.id != 3;
});

//for each p runs pic
P.forEach(pic);

/** @type {string[]} Category filter buttons. */
var CATS = ["All", "Food", "Drinks", "Household"],
  GOALS = [
    ["", "Any goal"],
    ["su", "Low sugar"],
    ["ca", "Low carb"],
    ["eco", "Eco A"],
    ["lf", "Lactose free"],
  ];

/** @type {number[]} Order in which button colour classes are used. */
var ORDER = [0, 3, 2, 1, 4],
  k = 0;

  /**
 * Page state.
 * @type {Object}
 * @property {string} view Current screen.
 * @property {Object<string,number>} cart Product id to quantity.
 * @property {number[]} cmp Ids being compared.
 * @property {?number} pick Compare slot being chosen, or null.
 * @property {?number} pid Product being viewed.
 * @property {string} q Search text.
 * @property {string} cat Selected category.
 * @property {string} goal Selected goal.
 * @property {?number} max Max price, or null for any.
 * @property {?string} user Logged-in name.
 * @property {?string} token Login token.
 * @property {boolean} reg Toggled but never read.
 * @property {boolean} hideOut Hide out-of-stock items.
 * @property {boolean} ecoOnly Hide Eco C items.
 * @property {boolean} halal Show halal items only.
 * @property {boolean} local Show local items only (no button sets it here).
 */
var S = {
  view: "home",
  cart: {},
  cmp: [1, 3],
  pick: null,
  pid: null,
  q: "",
  cat: "All",
  goal: "",
  max: null,
  user: null,
  reg: false,
  hideOut: false,
  ecoOnly: false,
  halal: false,
  local: false,
  token: null,
};

/** @type {boolean} True while the page is using sample products. */
var DEMO = true;

try {
  var sv = JSON.parse(localStorage.getItem("pp") || "{}");
  ["cart", "user", "token", "hideOut", "ecoOnly"].forEach(function (x) {
    if (sv[x] !== undefined) S[x] = sv[x];
  });
} catch (e) {}

// saves basket, user, token, and 2 settings in the browser
function keep() {
  try {
    localStorage.setItem(
      "pp",
      JSON.stringify({
        cart: S.cart,
        user: S.user,
        token: S.token,
        hideOut: S.hideOut,
        ecoOnly: S.ecoOnly,
      }),
    );
  } catch (e) {}
}

// groups a category to food drinks or household
function grp(p) {
  return /household|softener|clean|laundry/i.test(p.c)
    ? "Household"
    : /dairy|beverage|drink/i.test(p.c)
      ? "Drinks"
      : "Food";
}

// Checks Halal, true for non household items in demo or with certificate
function isHalal(p) {
  return p.c != "Household" && (DEMO || !!p.halal);
}

// Backend calls live in api.js
function g(i) {
  return P.filter(function (x) {
    return x.id == i;
  })[0];
}

// Picks the next button Colour
function cl() {
  return "c" + ORDER[k++ % 5];
}

/**
 * @param {string} l Label.
 * @param {string} a Action (data-a).
 * @param {*} [v] Value (data-v).
 * @param {string} [x] Extra class.
 * @param {boolean} [d] Disabled.
 * @returns {string} Button HTML.
 */
function btn(l, a, v, x, d) {
  return (
    '<button class="btn ' +
    cl() +
    " " +
    (x || "") +
    '" data-a="' +
    a +
    '" data-v="' +
    (v === undefined ? "" : v) +
    '"' +
    (d ? " disabled" : "") +
    ">" +
    l +
    "</button>"
  );
}

// Writes price in RM Suffix
function rm(v) {
  return "RM " + v.toFixed(2);
}

// stock label from "in", "low", "out"
function stl(s) {
  return !s
    ? '<span class="mut">Stock not checked</span>'
    : s == "in"
      ? '<span class="in">● In stock</span>'
      : s == "low"
        ? '<span class="low">● Low stock</span>'
        : '<span class="out">● Out of stock</span>';
}

// tags such as low sugar or halal
function tags(p) {
  var t = [],
    h = p.c != "Household";
  if (p.c == "Dairy" && p.lactose === false)
    t.push(["Lactose free", "#dfe9fb"]);
  if (p.c == "Dairy" && p.lactose === true)
    t.push(["Contains lactose", "#fbe0ea"]);
  if (p.origin == "Malaysia") t.push(["Local brand", "#d7f0dc"]);
  if (p.umkm) t.push(["Local SME", "#fde7c8"]);
  if (h && p.su != null && p.su <= 5) t.push(["Low sugar", "#fde7c8"]);
  if (h && p.ca != null && p.ca <= 10) t.push(["Low carb", "#dfe9fb"]);
  if (p.eco == "A") t.push(["Eco A", "#d7f0dc"]);
  if (isHalal(p)) t.push(["Halal", "#e8e2fb"]);
  return t
    .map(function (x) {
      return (
        '<span class="tag" style="background:' + x[1] + '">' + x[0] + "</span>"
      );
    })
    .join("");
}

// list of nutrition val with units
function nut(p) {
  return [
    ["Energy", p.kcal, "kcal"],
    ["Sugar", p.su, "g"],
    ["Carbs", p.ca, "g"],
    ["Protein", p.pro, "g"],
    ["Fat", p.fat, "g"],
    ["Sodium", p.na, "mg"],
  ];
}

/**
 * value with unit or dash 
 * @param v = value
 * @param u = unit
*/
function val(v, u) {
  return v == null ? "—" : v + " " + u;
}

/**
 * Builds the Card for the product
 * @param {p}  
 * @returns card graphic 
 */
function card(p) {
  return (
    '<div class="card"><div class="th t' +
    (p.id % 5) +
    '" data-a="open" data-v="' +
    p.id +
    '">' +
    p.e +
    '</div><div class="br">' +
    p.b +
    " · " +
    p.s +
    '</div><div class="nm">' +
    p.n +
    '</div><div class="pc">' +
    rm(p.p) +
    '</div><div style="font-size:11px">' +
    stl(p.st) +
    '</div><div style="margin-top:6px">' +
    tags(p) +
    "</div>" +
    (p.c != "Household"
      ? '<div class="mut">Sugar ' +
        val(p.su, "g") +
        " · Carbs " +
        val(p.ca, "g") +
        "</div>"
      : "") +
    '<div class="g1">' +
    btn("Alternatives", "open", p.id) +
    btn("+ Basket", "add", p.id, "", p.st == "out") +
    "</div></div>"
  );
}

/** @returns {string} Cards for products that pass every filter. */
function list() {
  var l = P.filter(function (p) {
    var h = p.c != "Household";
    if (S.cat != "All" && grp(p) != S.cat) return 0;
    if (S.q && (p.b + " " + p.n).toLowerCase().indexOf(S.q.toLowerCase()) < 0)
      return 0;
    if (S.max != null && p.p > S.max) return 0;
    if (S.goal == "su" && !(h && p.su != null && p.su <= 5)) return 0;
    if (S.goal == "ca" && !(h && p.ca != null && p.ca <= 10)) return 0;
    if (S.goal == "lf" && !(p.c == "Dairy" && p.lactose === false)) return 0;
    if (S.goal == "eco" && p.eco != "A") return 0;
    if (S.halal && !isHalal(p)) return 0;
    if (S.local && p.origin != "Malaysia" && !p.umkm) return 0;
    if (S.hideOut && p.st == "out") return 0;
    if (S.ecoOnly && p.eco == "C") return 0;
    return 1;
  });
  return (
    '<div class="mut" style="margin-top:6px">' +
    l.length +
    " products at AEON</div>" +
    (l.length
      ? '<div class="grid">' + l.map(card).join("") + "</div>"
      : '<div class="panel mut">No products match. Try clearing a filter.</div>')
  );
}


/** @returns {string} Home screen: search, features, popular picks. */
function home() {
  return (
    '<section class="hero"><h1>Pure Pick.<span>Shop Smart.</span></h1><p>Find halal, healthy and affordable groceries at AEON, and discover better alternatives.</p><div class="sr"><input id="hq" placeholder="Search for products...">' +
    btn("Search", "hs") +
    "</div></section>" +
    '<h2>Our Features</h2><div class="mut">Tap a feature to start.</div><div class="feat">' +
    '<button class="fc f0" data-a="go" data-v="finder"><i>🔍</i><b>Smart Alternative Finder</b>Find cheaper or healthier alternatives.</button>' +
    '<button class="fc f1" data-a="go" data-v="compare"><i>⚖️</i><b>Side-by-Side Comparison</b>Compare price, size and ingredients.</button>' +
    '<button class="fc f2" data-a="go" data-v="basket"><i>🧺</i><b>Smart Grocery Basket</b>Save your monthly grocery list.</button>' +
    '<button class="fc f3" data-a="filt"><i>🎚️</i><b>Smart Filtering System</b>Narrow results by goal and budget.</button></div>' +
    '<h2>Popular picks</h2><div class="grid">' +
    [1, 4, 6, 8].map(g).filter(Boolean).map(card).join("") +
    "</div>"
  );
}

/** @returns {string} Max price slider HTML. */
function slider() {
  var top = Math.ceil(
      Math.max.apply(
        0,
        P.map(function (p) {
          return p.p;
        }),
      ),
    ),
    v = S.max == null ? top : S.max;
  return (
    '<div class="sl"><div class="row"><span>Max price</span><b id="mv">' +
    (S.max == null ? "Any price" : rm(v)) +
    '</b></div><input type="range" id="max" aria-label="Max price" min="1" max="' +
    top +
    '" step="0.5" value="' +
    v +
    '"></div>'
  );
}

/** @returns {string} Finder screen: search, filters and results. */
function finder() {

/**
 * Inside finder(). Builds a dropdown.
 * @param {string[][]} a Options as [value, label].
 * @param {string} v Selected value.
 * @param {string} f State field to update.
 * @returns {string} Select HTML.
 */
  function sel(a, v, f) {
    return (
      '<select class="chip" data-f="' +
      f +
      '">' +
      a
        .map(function (o) {
          return (
            '<option value="' +
            o[0] +
            '"' +
            (o[0] == v ? " selected" : "") +
            ">" +
            o[1] +
            "</option>"
          );
        })
        .join("") +
      "</select>"
    );
  }
  return (
    '<h2 style="margin-top:4px">Alternative Finder</h2><div class="mut">Pick a product to see its alternatives.</div><div style="margin:10px 0"><input class="inp" style="width:100%;border-color:var(--line);background:var(--card);color:var(--ink)" id="q" placeholder="Search brand or product..." value="' +
    S.q +
    '"></div>' +
    '<div class="chips">' +
    CATS.map(function (c) {
      return (
        '<button class="chip' +
        (S.cat == c ? " on" : "") +
        '" data-a="cat" data-v="' +
        c +
        '">' +
        c +
        "</button>"
      );
    }).join("") +
    "</div>" +
    '<div class="chips">' +
    sel(GOALS, S.goal, "goal") +
    '<button class="chip" data-a="clr">Clear all</button><button class="chip' +
    (S.halal ? " on" : "") +
    '" data-a="halal">Halal only</button></div>' +
    slider() +
    '<div id="res">' +
    list() +
    "</div>"
  );
}

/** @returns {string} Details of S.pid plus same-category alternatives. */
function product() {
  var p = g(S.pid),
    al = P.filter(function (x) {
      return x.c == p.c && x.id != p.id;
    }).sort(function (a, b) {
      return a.p - b.p;
    }),
    h = p.c != "Household";
  return (
    '<button class="bk" data-a="go" data-v="finder">← Back to Finder</button><div class="panel"><div class="alt"><div class="th t' +
    (p.id % 5) +
    '">' +
    p.e +
    '</div><div><div class="br">' +
    p.b +
    " · " +
    p.s +
    '</div><div class="nm" style="font-size:17px">' +
    p.n +
    '</div><div class="pc">' +
    rm(p.p) +
    ' <span style="font-size:11px;font-weight:500">at AEON</span></div><div style="font-size:12px">' +
    stl(p.st) +
    (p.aisle ? " · " + p.aisle : "") +
    "</div></div></div>" +
    '<div style="margin:10px 0 6px">' +
    tags(p) +
    '</div><div style="font-size:12px"><b>Ingredients:</b> ' +
    p.ing +
    "</div>" +
    '<div class="info">' +
    (h
      ? "<div><b>Nutrition per 100 g/ml</b>" +
        nut(p)
          .map(function (x) {
            return (
              '<div class="row"><span>' +
              x[0] +
              "</span><span>" +
              val(x[1], x[2]) +
              "</span></div>"
            );
          })
          .join("") +
        "</div>"
      : "") +
    "<div><b>Brand info</b>" +
    [
      ["Company", p.company],
      ["Brand from", p.origin],
      ["Made in", p.made],
      ["Local", p.origin == "Malaysia" || p.umkm ? "✓" : null],
      ["Halal", isHalal(p) ? "✓" : null],
    ]
      .map(function (x) {
        return (
          '<div class="row"><span>' +
          x[0] +
          "</span><span>" +
          (x[1] || "—") +
          "</span></div>"
        );
      })
      .join("") +
    "</div></div>" +
    '<div class="g2" style="margin-top:12px">' +
    btn("+ Basket", "add", p.id, "", p.st == "out") +
    btn("Compare", "cmpw", p.id) +
    "</div></div>" +
    (p.st == "out"
      ? '<div class="panel" style="background:#fde7c8;color:#2B2433;border:0">Out of stock at AEON. These alternatives are available instead.</div>'
      : "") +
    '<h2>Alternatives</h2><div class="mut">Other brands in ' +
    p.c +
    ", cheapest first.</div>" +
    al
      .map(function (a) {
        var d = a.p - p.p;
        return (
          '<div class="panel"><div class="alt"><div class="th t' +
          (a.id % 5) +
          '">' +
          a.e +
          '</div><div><div class="row"><div><div class="br">' +
          a.b +
          " · " +
          a.s +
          '</div><div class="nm">' +
          a.n +
          '</div></div><div style="text-align:right"><div class="pc" style="margin:0">' +
          rm(a.p) +
          '</div><span class="diff" style="background:' +
          (d < 0 ? "#dff0d3" : d > 0 ? "#fde7c8" : "#e8e2fb") +
          '">' +
          (d < 0 ? rm(-d) + " cheaper" : d > 0 ? "+" + rm(d) : "same price") +
          "</span></div></div>" +
          '<div style="margin:8px 0 4px">' +
          tags(a) +
          '</div><div style="font-size:11px;color:var(--mut)">' +
          a.ing +
          '</div><div class="g2">' +
          btn("Compare", "cmp2", p.id + "," + a.id) +
          btn("+ Basket", "add", a.id, "", a.st == "out") +
          "</div></div></div></div>"
        );
      })
      .join("")
  );
}


/**
 * @param {Object} p Product.
 * @returns {?number} Price per 100 g/ml, or null if the size can't be read.
 */
function per100(p) {
  var m = /^([\d.]+)\s*(kg|g|ml|l)$/i.exec(p.s || "");
  if (!m) return null;
  var big = /^(kg|l)$/i.test(m[2]);
  return (p.p / (m[1] * (big ? 1000 : 1))) * 100;
}


/** @returns {string} Comparison table for 2 or 3 products. */
function compare() {
  var C = S.cmp.map(g).filter(Boolean);
  if (C.length < 2) return compareEmpty(C);
  var slots =
    C.map(function (p, i) {
      return (
        '<div class="slot"><div class="th t' +
        (p.id % 5) +
        '">' +
        p.e +
        "</div><b>" +
        p.b +
        "</b><div>" +
        p.n +
        '</div><div style="margin-top:6px"><button class="chip" data-a="pk" data-v="' +
        i +
        '">Change</button>' +
        (C.length > 2
          ? ' <button class="chip" data-a="rmv" data-v="' + i + '">✕</button>'
          : "") +
        "</div></div>"
      );
    }).join("") +
    (C.length < 3
      ? '<div class="slot" style="display:flex;align-items:center;justify-content:center">' +
        btn("+ Add product", "pk", C.length) +
        "</div>"
      : "");


/**
 * Inside compare(). Finds the winning cells.
 * @param {Function} f Gets a number from a product.
 * @param {number} dir 1 if higher is better, -1 if lower.
 * @returns {boolean[]} One flag per product.
 */
  function best(f, dir) {
    var v = C.map(f).map(function (x) {
        return x == null || x < 0 ? (dir > 0 ? -1e9 : 1e9) : x;
      }),
      m = dir > 0 ? Math.max.apply(0, v) : Math.min.apply(0, v);
    return v.map(function (x) {
      return (
        x === m &&
        Math.abs(x) !== 1e9 &&
        v.filter(function (y) {
          return y === m;
        }).length < v.length
      );
    });
  }
  
/**
 * Inside compare(). Builds one table row.
 * @param {string} l Row label.
 * @param {Function|number} f Value getter for best(), or 0.
 * @param {Function} fmt Turns a product into cell text.
 * @param {number} [dir] Direction for best().
 * @returns {string} Row HTML.
 */
  function row(l, f, fmt, dir) {
    var b = dir ? best(f, dir) : [];
    return (
      "<tr><th>" +
      l +
      "</th>" +
      C.map(function (p, i) {
        return "<td" + (b[i] ? ' class="best"' : "") + ">" + fmt(p) + "</td>";
      }).join("") +
      "</tr>"
    );
  }
  var hh = C.every(function (p) {
      return p.c != "Household";
    }),
    u = function (p) {
      return (
        p.p /
        (parseFloat(p.s) * (/kg|L$/.test(p.s) && !/mL/.test(p.s) ? 10 : 1))
      );
    };
  var ch = C.slice().sort(function (a, b) {
    return a.p - b.p;
  })[0];
  return (
    '<h2 style="margin-top:4px">Compare</h2><div class="mut">Choose up to 3 products from the same category.</div><div class="slots" style="margin-top:10px">' +
    slots +
    "</div>" +
    '<div class="tw"><table>' +
    row(
      "Price",
      function (p) {
        return p.p;
      },
      function (p) {
        return rm(p.p);
      },
      -1,
    ) +

    row("Per 100 g/ml", per100, function (p) {
        var v = per100(p);
        return v == null ? "—" : rm(v);
    }, -1) +

    row("Size", 0, function (p) {
      return p.s;
    }) +
    row("Ingredients", 0, function (p) {
      return p.ing;
    }) +
    (hh
      ? row(
          "Sugar /100",
          function (p) {
            return p.su;
          },
          function (p) {
            return val(p.su, "g");
          },
          -1,
        ) +
        row(
          "Carbs /100",
          function (p) {
            return p.ca;
          },
          function (p) {
            return val(p.ca, "g");
          },
          -1,
        )
      : "") +
    (hh
      ? ["Energy", "Protein", "Fat", "Sodium"]
          .map(function (l) {
            return row(l + " /100", 0, function (p) {
              var x = nut(p).filter(function (n) {
                return n[0] == l;
              })[0];
              return val(x[1], x[2]);
            });
          })
          .join("")
      : "") +
    [
      ["Company", "company"],
      ["Brand from", "origin"],
      ["Made in", "made"],
    ]
      .map(function (x) {
        return row(x[0], 0, function (p) {
          return p[x[1]] || "—";
        });
      })
      .join("") +
    row("Local", 0, function (p) {
      return p.origin == "Malaysia" || p.umkm ? "✓" : "—";
    }) +
    (C.some(function (p) {
      return p.c == "Dairy";
    })
      ? row("Lactose", 0, function (p) {
          return p.lactose === false
            ? "Lactose free"
            : p.lactose === true
              ? "Contains lactose"
              : "—";
        })
      : "") +
    row(
      "Eco rating",
      function (p) {
        return "ABC".indexOf(p.eco);
      },
      function (p) {
        return "Eco " + (p.eco || "—");
      },
      -1,
    ) +
    row("Halal", 0, function (p) {
      return p.c == "Household"
        ? "Not applicable"
        : DEMO
          ? "✓"
          : p.halal
            ? "✓ JAKIM " + p.halal
            : "Not verified";
    }) +
    row("Stock", 0, function (p) {
      return stl(p.st);
    }) +
    "<tr><th></th>" +
    C.map(function (p) {
      return (
        "<td>" + btn("+ Basket", "add", p.id, "full", p.st == "out") + "</td>"
      );
    }).join("") +
    "</tr></table></div>" +
    '<div class="panel" style="font-size:13px">💡 Cheapest: <b>' +
    ch.b +
    " " +
    ch.n +
    "</b> at " +
    rm(ch.p) +
    '. Green cells show the best value in each row. Add only the one you choose to your basket.</div><div class="g1">' +
    btn("Start over", "cclr") +
    "</div>"
  );
}


/** @param {Object[]} C Chosen products. @returns {string} Screen for under 2. */
function compareEmpty(C) {
  var s = C.map(function (p, i) {
    return (
      '<div class="slot"><div class="th t' +
      (p.id % 5) +
      '">' +
      p.e +
      "</div><b>" +
      p.b +
      "</b><div>" +
      p.n +
      '</div><div style="margin-top:6px"><button class="chip" data-a="pk" data-v="' +
      i +
      '">Change</button> <button class="chip" data-a="rmv" data-v="' +
      i +
      '">✕</button></div></div>'
    );
  }).join("");
  for (var j = C.length; j < 2; j++)
    s +=
      '<div class="slot" style="display:flex;align-items:center;justify-content:center">' +
      btn("+ Add product", "pk", C.length) +
      "</div>";
  return (
    '<h2 style="margin-top:4px">Compare</h2><div class="mut">Pick 2 or 3 products from the same category.</div><div class="slots" style="margin-top:10px">' +
    s +
    '</div><div class="panel mut" style="text-align:center">Add at least 2 products to compare.</div><div style="margin-top:10px">' +
    btn("Back to Finder", "go", "finder") +
    "</div>"
  );
}


/** @returns {string} Product picker pop-up, or "" if closed. */
function sheet() {
  if (S.pick === null) return "";
  var oth = S.cmp.filter(function (x, i) {
      return i != S.pick;
    }),
    lock = oth.length ? g(oth[0]).c : null;
  return (
    '<div class="ov" data-a="close"><div class="sh" data-a="keep"><div class="row"><b>Choose a product</b><button class="chip" data-a="close">Close</button></div>' +
    (lock
      ? '<div class="mut">Showing ' +
        lock +
        " only, so you compare similar products.</div>"
      : "") +
    CATS.slice(1)
      .filter(function (c) {
        return P.some(function (p) {
          return grp(p) == c && (!lock || p.c == lock);
        });
      })
      .map(function (c) {
        return (
          '<div class="mut" style="margin:12px 0 2px">' +
          c +
          "</div>" +
          P.filter(function (p) {
            return grp(p) == c && (!lock || p.c == lock);
          })
            .map(function (p) {
              return (
                '<button class="pi" data-a="pickp" data-v="' +
                p.id +
                '"><span>' +
                p.e +
                " " +
                p.b +
                " " +
                p.n +
                " · " +
                p.s +
                "</span><b>" +
                rm(p.p) +
                "</b></button>"
              );
            })
            .join("")
        );
      })
      .join("") +
    "</div></div>"
  );
}

/** @returns {string} Basket items, quantities and total. */
function basket() {
  var ids = Object.keys(S.cart).filter(g);
  if (!ids.length)
    return (
      '<div class="panel" style="text-align:center;margin-top:20px"><div style="font-size:48px">🧺</div><p class="mut">Your basket is empty.</p>' +
      btn("Find products", "go", "finder") +
      "</div>"
    );
  var t = 0;
  return (
    '<h2 style="margin-top:4px">Smart Grocery Basket</h2><div class="panel">' +
    ids
      .map(function (i) {
        var p = g(i),
          q = S.cart[i];
        t += p.p * q;
        return (
          '<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><div>' +
          p.e +
          " <b>" +
          p.b +
          " " +
          p.n +
          '</b><div class="mut">' +
          p.s +
          " · " +
          rm(p.p) +
          '</div></div><div class="qty"><button data-a="dec" data-v="' +
          i +
          '">−</button>' +
          q +
          '<button data-a="add" data-v="' +
          i +
          '">+</button></div></div>'
        );
      })
      .join("") +
    '<div class="row" style="margin:14px 0"><b>Estimated total</b><b>' +
    rm(t) +
    '</b></div><div class="g2">' +
    btn("Save list", "save") +
    btn("Clear basket", "empty") +
    '</div><p class="mut">No in-app checkout. Items are bought in store at AEON.</p></div>'
  );
}

/** @returns {string} Login and settings screen. */
function account() {
  return (
    '<h2 style="margin-top:4px">Account</h2>' +
    (S.user
      ? '<div class="panel row"><div><b>' +
        S.user +
        '</b><div class="mut">Signed in</div></div>' +
        btn("Log out", "logout") +
        "</div>"
      : '<div class="panel f"><b>Login or sign up</b><p class="mut">Use your Google account to save your basket.</p>' +
        btn("Continue with Google", "dologin", "", "full") +
        "</div>") +
    '<h2>Settings</h2><div class="panel"><div class="tg"><span>Hide out-of-stock items</span>' +
    btn(S.hideOut ? "On" : "Off", "tg", "hideOut") +
    '</div><div class="tg"><span>Hide Eco C products</span>' +
    btn(S.ecoOnly ? "On" : "Off", "tg", "ecoOnly") +
    '</div><div class="tg"><span>Halal status</span><span>✓</span></div></div>'
  );
}


/** @type {Object<string,Function>} Screen name to screen function. */
var V = {
  home: home,
  finder: finder,
  product: product,
  compare: compare,
  basket: basket,
  account: account,
};

/**
 * Redraws screen, pop-up, menu and header, and saves state.
 * Also attaches sl.oninput (price slider) and q.oninput (search box).
 */
function render() {
  k = 0;
  document.getElementById("app").innerHTML = V[S.view]();
  document.getElementById("sheet").innerHTML = sheet();
  var n = 0;
  for (var i in S.cart) if (g(i)) n += S.cart[i];
  keep();
  var act = S.view == "product" ? "finder" : S.view;
  document.getElementById("nav").innerHTML = [
    ["home", "🏠", "Home"],
    ["finder", "🔍", "Finder"],
    ["compare", "⚖️", "Compare"],
    ["basket", "🧺", "Basket" + (n ? " (" + n + ")" : "")],
  ]
    .map(function (t) {
      return (
        '<button class="' +
        (act == t[0] ? "on" : "") +
        '" data-a="go" data-v="' +
        t[0] +
        '"><span>' +
        t[1] +
        "</span>" +
        t[2] +
        "</button>"
      );
    })
    .join("");
  document.getElementById("hr").innerHTML =
    '<button class="chip" data-a="go" data-v="account">' +
    (S.user ? "👤 " + S.user : "👤 Login") +
    "</button>";
  var sl = document.getElementById("max");
  if (sl)
    sl.oninput = function () {
      S.max = +sl.value >= +sl.max ? null : +sl.value;
      document.getElementById("mv").textContent =
        S.max == null ? "Any price" : rm(S.max);
      document.getElementById("res").innerHTML = list();
    };
  var q = document.getElementById("q");
  if (q)
    q.oninput = function () {
      S.q = q.value;
      document.getElementById("res").innerHTML = list();
    };
}

/** @param {string} t Message shown for 1.5 seconds. */
function toast(t) {
  var e = document.getElementById("toast");
  e.textContent = t;
  e.style.opacity = 1;
  setTimeout(function () {
    e.style.opacity = 0;
  }, 1500);
}

/** @param {string} v Screen to open. */
function go(v) {
  S.view = v;
  if (location.hash != "#" + v) location.hash = v;
  render();
  window.scrollTo(0, 0);
}

/** @param {number|string} i Product id to add to the basket. */
function add(i) {
  S.cart[i] = (S.cart[i] || 0) + 1;
}
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-a]");
  if (!b || b.disabled) return;
  var a = b.dataset.a,
    v = b.dataset.v;
  if (a == "keep") return;
  if (a == "go") return go(v);
  if (a == "open") {
    S.pid = +v;
    return go("product");
  }
  if (a == "cmpw") {
    var p = g(v),
      o = P.filter(function (x) {
        return x.c == p.c && x.id != p.id;
      }).sort(function (x, y) {
        return x.p - y.p;
      })[0];
    S.cmp = o ? [p.id, o.id] : [p.id];
    return go("compare");
  }
  if (a == "cmp2") {
    S.cmp = v.split(",").map(Number);
    return go("compare");
  }
  if (a == "hs") {
    S.q = document.getElementById("hq").value;
    return go("finder");
  }
  if (a == "filt") {
    S.goal = "su";
    return go("finder");
  }
  if (a == "add") {
    add(v);
    toast("Added to basket");
  } else if (a == "addall") {
    S.cmp.forEach(function (i) {
      if (g(i).st != "out") add(i);
    });
    toast("Added to basket");
  } else if (a == "dec") {
    S.cart[v]--;
    if (S.cart[v] < 1) delete S.cart[v];
  } else if (a == "halal") S.halal = !S.halal;
  else if (a == "local") S.local = !S.local;
  else if (a == "cat") S.cat = v;
  else if (a == "clr") {
    S.q = "";
    S.cat = "All";
    S.goal = "";
    S.max = null;
    S.halal = false;
    S.local = false;
  } else if (a == "pk") S.pick = +v;
  else if (a == "close") S.pick = null;
  else if (a == "rmv") S.cmp.splice(+v, 1);
  else if (a == "cclr") S.cmp = [];
  else if (a == "pickp") {
    var id = +v;
    if (S.cmp.indexOf(id) > -1) toast("Already in comparison");
    else {
      S.cmp[S.pick] = id;
    }
    S.pick = null;
  } else if (a == "save") {
    if (DEMO || !S.token) toast("Saved on this device");
    else
      API.saveBasket(S.cart)
        .then(function () {
          toast("List saved to your account");
        })
        .catch(function (er) {
          toast(
            er.status == 401
              ? "Log in again to save online"
              : "Could not save online",
          );
        });
  } else if (a == "empty") S.cart = {};
  else if (a == "reg") S.reg = !S.reg;
  else if (a == "tg") S[v] = !S[v];
  else if (a == "logout") {
    S.user = null;
    S.token = null;
    S.cart = {};
  } else if (a == "dologin") {
    if (DEMO) {
      S.user = "Demo user";
      return go("home");
    }
    API.login();
    return;
  }
  render();
});
document.addEventListener("change", function (e) {
  var f = e.target.dataset.f;
  if (f) {
    S[f] = e.target.value;
    render();
  }
});
document.addEventListener("keydown", function (e) {
  if (e.key == "Enter" && e.target.id == "hq") {
    S.q = e.target.value;
    go("finder");
  }
});

/** Opens the screen named after # in the address. */
function fh() {
  var h = location.hash.slice(1);
  if (V[h] && h != S.view) {
    if (h == "product" && !S.pid) h = "finder";
    S.view = h;
    render();
  }
}
window.addEventListener("hashchange", fh);
var hp = new URLSearchParams(location.hash.slice(1));
if (hp.get("access_token")) {
  S.token = hp.get("access_token");
  history.replaceState(null, "", location.pathname);
  API.me()
    .then(function (d) {
      S.user = String(d.name).replace(/[<>&"]/g, "");
      render();
      if (!Object.keys(S.cart).length)
        API.loadBasket().then(function (x) {
          S.cart = x.items || {};
          render();
        });
    })
    .catch(function () {
      S.token = null;
      toast("Login failed, try again");
    });
}

/**
 * Strips < > & " from text fields except img. Call before pic().
 * Not called yet in the current code.
 * @param {Object} p Product (changed in place).
 */
function clean(p) {
  for (var key in p)
    if (typeof p[key] == "string" && key != "img")
      p[key] = p[key].replace(/[<>&"]/g, "");
}

/**
 * Replaces the samples with backend products and redraws.
 * @param {?Object[]} d Products; ignored if empty.
 */
function use(d) {
  if (!d || !d.length) return;
  d.forEach(function (p) {
    pic(p);
    p.ing = p.ing || "—";
  });
  P = d;
  DEMO = false;
  render();
}

fh();
render();
try {
  use(JSON.parse(localStorage.getItem("ppd")));
} catch (e) {}
API.products()
  .then(function (d) {
    use(d);
    try {
      localStorage.setItem("ppd", JSON.stringify(d));
    } catch (e) {}
  })
  .catch(function () {});
