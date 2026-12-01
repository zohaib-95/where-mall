/* Where Mall — données
   - Enseignes, niveaux et zones : repris de la version actuelle de l'application (annuaires officiels Westfield consultés).
   - Plan intérieur (couloirs, emplacements x/y, ascenseurs, toilettes…) : DONNÉES DE DÉMONSTRATION FICTIVES.
     Le niveau de chaque magasin est réel, sa position sur le plan ne l'est pas.
   - Marques vendues et prix indicatifs : DONNÉES DE DÉMONSTRATION, non reliées aux stocks réels. */

const CATS = {
  mode: { fr: "Vêtements", en: "Clothing", color: "#6D3FD8" },
  sport: { fr: "Sport", en: "Sport", color: "#1F7A6D" },
  beaute: { fr: "Beauté", en: "Beauty", color: "#B23A7A" },
  tech: { fr: "Technologie", en: "Tech", color: "#2457B8" },
  culture: { fr: "Culture et loisirs", en: "Culture", color: "#8A5A00" },
  maison: { fr: "Maison", en: "Home", color: "#5F6B2E" },
  alimentation: { fr: "Alimentation", en: "Food", color: "#B4532A" },
  sante: { fr: "Santé", en: "Health", color: "#1F7A4D" },
  jouets: { fr: "Jouets", en: "Toys", color: "#C2410C" },
  services: { fr: "Services", en: "Services", color: "#4B4468" }
};

/* [nom, catégorie, niveau, zone, tags produits, dépense typique € (démo)] */
const MALLS = {
  forum: {
    name: "Westfield Forum des Halles", city: "Paris 1er", lat: 48.8625, lon: 2.3470,
    url: "https://www.westfield.com/fr/france/forumdeshalles/boutiques",
    floors: [0, -1, -2, -3], entry: 0,
    stores: [
      ["Aroma-Zone", "beaute", 0, "Lescot", ["soin"], 15],
      ["Nike", "sport", 0, "Lescot", ["chaussure", "vetement", "sport"], 60],
      ["Fnac", "tech", -1, "Lescot", ["livre", "audio", "ordinateur", "jeuvideo", "telephone"], 40],
      ["H&M", "mode", -1, "Lescot", ["vetement"], 30],
      ["Maisons du Monde", "maison", -1, "Berger", ["maison"], 25],
      ["Zara Woman", "mode", -2, "Berger", ["vetement"], 40],
      ["Pharmacie du Forum des Halles", "sante", -2, "Rambuteau", ["sante", "soin"], 12],
      ["Franck Provost", "beaute", -2, "Lescot", ["coiffure"], 35],
      ["Bershka", "mode", -3, "Place Carrée", ["vetement"], 25],
      ["Stradivarius", "mode", -3, "Place Carrée", ["vetement"], 25],
      ["Etam", "mode", -3, "Rambuteau", ["lingerie", "vetement"], 25],
      ["Photomaton", "services", -3, "Rambuteau", ["photo"], 6],
      ["Intersport", "sport", -3, "Lescot", ["chaussure", "sport", "vetement"], 45],
      ["Sephora", "beaute", -3, "Berger", ["parfum", "maquillage", "soin"], 35],
      ["Free", "tech", -3, "Berger", ["telephone"], 20],
      ["SFR", "tech", -3, "Berger", ["telephone"], 20]
    ],
    food: -3, parking: -3, atm: [0, -2]
  },
  quatre: {
    name: "Westfield Les 4 Temps / CNIT", city: "Puteaux (La Défense)", lat: 48.8913, lon: 2.2388,
    url: "https://www.westfield.com/fr/france/les4temps/boutiques",
    floors: [0, 1], entry: 0,
    stores: [
      ["Auchan", "alimentation", 0, "Mandarine", ["alimentaire", "maison"], 30],
      ["Cultura", "culture", 0, "Cassis", ["livre", "loisir"], 20],
      ["Decathlon", "sport", 0, "CNIT", ["sport", "chaussure", "vetement"], 35],
      ["Fnac", "tech", 0, "CNIT", ["livre", "audio", "ordinateur", "jeuvideo", "telephone"], 40],
      ["Apple Store", "tech", 1, "Framboise", ["telephone", "ordinateur", "audio"], 80],
      ["Adidas", "sport", 1, "Kiwi", ["chaussure", "vetement", "sport"], 55],
      ["Nature & Découvertes", "maison", 1, "Kiwi", ["maison", "cadeau"], 25],
      ["Pharmacie de Westfield Les 4 Temps", "sante", 1, "Kiwi", ["sante", "soin"], 12],
      ["Bershka", "mode", 1, "Cassis", ["vetement"], 25],
      ["Foot Locker", "sport", 1, "Cassis", ["chaussure", "vetement"], 70],
      ["Kiko Milano", "beaute", 1, "Cassis", ["maquillage", "soin"], 15],
      ["Lego Store", "jouets", 1, "Cassis", ["jouet"], 30],
      ["Micromania", "tech", 1, "Cassis", ["jeuvideo"], 30],
      ["Pop Mart", "jouets", 1, "Cassis", ["jouet"], 20],
      ["Sephora", "beaute", 1, "Cassis", ["parfum", "maquillage", "soin"], 35],
      ["Uniqlo", "mode", 1, "Cassis", ["vetement"], 30],
      ["Darty", "tech", 1, "Mandarine", ["ordinateur", "audio", "telephone", "electromenager"], 50],
      ["H&M", "mode", 1, "Framboise", ["vetement"], 30],
      ["Zara", "mode", 1, "Clairière", ["vetement", "chaussure"], 35]
    ],
    food: 1, parking: 0, atm: [0, 1]
  }
};

/* Mots du quotidien → tags produits */
const PRODUCTS = {
  chaussure: ["chaussure", "chaussures", "basket", "baskets", "sneaker", "sneakers", "running", "crampon", "crampons", "shoes", "trainers"],
  vetement: ["vetement", "vetements", "pantalon", "jean", "jeans", "robe", "tshirt", "t-shirt", "tee-shirt", "pull", "sweat", "veste", "chemise", "jupe", "manteau", "haut", "short", "clothes", "trousers", "dress", "jacket", "shirt"],
  lingerie: ["lingerie", "soutien-gorge", "pyjama", "culotte"],
  parfum: ["parfum", "parfums", "eau de toilette", "perfume"],
  maquillage: ["maquillage", "rouge a levres", "mascara", "fond de teint", "vernis", "makeup", "lipstick"],
  soin: ["creme", "soin", "soins", "huile", "savon", "shampoing", "skincare", "cream"],
  telephone: ["telephone", "smartphone", "portable", "forfait", "mobile", "coque", "phone"],
  ordinateur: ["ordinateur", "pc", "laptop", "tablette", "computer", "tablet", "clavier", "souris"],
  audio: ["casque", "ecouteurs", "enceinte", "headphones", "earbuds", "speaker"],
  jeuvideo: ["console", "jeu video", "jeux video", "manette", "gaming", "video game"],
  livre: ["livre", "livres", "manga", "bd", "roman", "book", "books"],
  loisir: ["loisir", "papeterie", "carnet", "dessin", "peinture"],
  jouet: ["jouet", "jouets", "figurine", "peluche", "toy", "toys"],
  maison: ["deco", "decoration", "coussin", "bougie", "meuble", "vaisselle", "mug", "home"],
  cadeau: ["cadeau", "gift"],
  alimentaire: ["courses", "nourriture", "snack", "boisson", "epicerie", "food", "groceries"],
  sante: ["pharmacie", "medicament", "medicaments", "doliprane", "parapharmacie", "pharmacy", "medicine"],
  coiffure: ["coiffeur", "coiffure", "coupe", "cheveux", "hairdresser"],
  photo: ["photo d'identite", "photo identite", "photomaton", "photo"],
  sport: ["sport", "ballon", "fitness", "velo", "maillot", "gourde", "football"],
  electromenager: ["electromenager", "aspirateur", "television", "tele", "tv"]
};

/* Marques → enseignes susceptibles de les vendre (DÉMO, à confirmer en magasin) */
const BRANDS = {
  nike: { label: "Nike", words: ["nike", "air max", "airmax", "air force", "jordan", "dunk"], stores: ["Nike", "Intersport", "Foot Locker"], tag: "chaussure" },
  adidas: { label: "Adidas", words: ["adidas", "stan smith", "superstar", "samba", "gazelle"], stores: ["Adidas", "Intersport", "Foot Locker"], tag: "chaussure" },
  apple: { label: "Apple", words: ["apple", "iphone", "ipad", "airpods", "macbook", "mac", "apple watch"], stores: ["Apple Store", "Fnac", "Darty", "Free", "SFR"], tag: "telephone" },
  samsung: { label: "Samsung", words: ["samsung", "galaxy"], stores: ["Fnac", "Darty", "Free", "SFR"], tag: "telephone" },
  console: { label: "PlayStation · Xbox · Nintendo", words: ["playstation", "ps5", "ps4", "xbox", "nintendo", "switch"], stores: ["Micromania", "Fnac", "Darty"], tag: "jeuvideo" },
  lego: { label: "LEGO", words: ["lego"], stores: ["Lego Store"], tag: "jouet" },
  luxe: { label: "Dior · Chanel · YSL", words: ["dior", "chanel", "ysl", "lancome", "guerlain"], stores: ["Sephora"], tag: "parfum" },
  popmart: { label: "Pop Mart", words: ["labubu", "pop mart", "blind box"], stores: ["Pop Mart"], tag: "jouet" }
};

/* Services (emplacements fictifs sur le plan de démonstration) */
const SERVICES = {
  wc: { fr: "Toilettes", en: "Toilets", words: ["toilette", "toilettes", "wc", "toilet", "toilets", "restroom"], glyph: "WC", minutes: 5 },
  food: { fr: "Restauration", en: "Food court", words: ["restaurant", "restauration", "manger", "food", "eat", "cafe", "dejeuner"], glyph: "R", minutes: 25, spend: 15 },
  atm: { fr: "Distributeur", en: "Cash machine", words: ["distributeur", "dab", "retrait", "atm", "cash", "billets"], glyph: "€", minutes: 2 },
  parking: { fr: "Parking", en: "Car park", words: ["parking", "voiture", "car park", "car"], glyph: "P", minutes: 0 },
  info: { fr: "Accueil", en: "Information", words: ["accueil", "information", "info", "aide", "help"], glyph: "i", minutes: 3 },
  lift: { fr: "Ascenseur", en: "Lift", words: ["ascenseur", "lift", "elevator"], glyph: "A", minutes: 0 }
};

/* ----- Plan de démonstration (unités : 1 = 0,25 m) ----- */
const MAP_W = 1000, MAP_H = 640;
const VX = [200, 500, 800];            // couloirs verticaux
const VY = [100, 200, 320, 440, 540];  // croisements
const HX = [60, 200, 350, 500, 650, 800, 940]; // couloir principal (y = 320)
const SLOT_Y = [100, 200, 440, 540];
/* Emplacements de boutiques : couloir x, croisement y, côté */
const SLOTS = [];
VX.forEach(x => SLOT_Y.forEach(y => ["L", "R"].forEach(side => SLOTS.push({ x, y, side }))));
/* Liaisons verticales, identiques à chaque niveau */
const CONNECTORS = [
  { id: "liftA", kind: "lift", x: 350, y: 320, fr: "Ascenseur A", en: "Lift A" },
  { id: "liftB", kind: "lift", x: 940, y: 320, fr: "Ascenseur B", en: "Lift B" },
  { id: "esc", kind: "escalator", x: 650, y: 320, fr: "Escalator", en: "Escalator" },
  { id: "stairs", kind: "stairs", x: 500, y: 100, fr: "Escaliers", en: "Stairs" }
];
/* Services fixes par niveau (démo) */
function servicePoints(mall) {
  const pts = [];
  mall.floors.forEach(f => {
    pts.push({ kind: "wc", f, x: 200, y: 320 });
    if (mall.atm.includes(f)) pts.push({ kind: "atm", f, x: 500, y: 320 });
    if (f === mall.entry) pts.push({ kind: "info", f, x: 60, y: 320 });
    if (f === mall.food) pts.push({ kind: "food", f, x: 800, y: 320 });
    if (f === mall.parking) pts.push({ kind: "parking", f, x: f === mall.entry ? 500 : 60, y: f === mall.entry ? 540 : 320 });
  });
  return pts;
}
