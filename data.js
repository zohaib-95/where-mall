/* Where Mall — données
   - Enseignes, niveaux et zones : repris de la version actuelle de l'application (annuaires officiels Westfield consultés).
   - Plan intérieur (couloirs, emplacements x/y, ascenseurs, toilettes…) : DONNÉES DE DÉMONSTRATION FICTIVES.
     Le niveau de chaque magasin est réel, sa position sur le plan ne l'est pas.
   - Marques vendues et prix indicatifs : DONNÉES DE DÉMONSTRATION, non reliées aux stocks réels. */

/* Catégories (fr / en / es) */
const CATS = {
  mode: { fr: "Vêtements", en: "Clothing", es: "Ropa", color: "#6D3FD8" },
  sport: { fr: "Sport", en: "Sport", es: "Deporte", color: "#1F7A6D" },
  beaute: { fr: "Beauté", en: "Beauty", es: "Belleza", color: "#B23A7A" },
  tech: { fr: "Technologie", en: "Tech", es: "Tecnología", color: "#2457B8" },
  culture: { fr: "Culture et loisirs", en: "Culture", es: "Cultura y ocio", color: "#8A5A00" },
  maison: { fr: "Maison", en: "Home", es: "Hogar", color: "#5F6B2E" },
  alimentation: { fr: "Alimentation", en: "Food", es: "Alimentación", color: "#B4532A" },
  sante: { fr: "Santé", en: "Health", es: "Salud", color: "#1F7A4D" },
  jouets: { fr: "Jouets", en: "Toys", es: "Juguetes", color: "#C2410C" },
  services: { fr: "Services", en: "Services", es: "Servicios", color: "#4B4468" }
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
      ["Adidas", "sport", 0, "Canopée", ["chaussure", "vetement", "sport"], 55],
      ["Casetify", "tech", 0, "Rambuteau", ["telephone"], 40],
      ["Fnac", "tech", -1, "Lescot", ["livre", "audio", "ordinateur", "jeuvideo", "telephone"], 40],
      ["H&M", "mode", -1, "Lescot", ["vetement"], 30],
      ["Maisons du Monde", "maison", -1, "Berger", ["maison"], 25],
      ["Lacoste", "mode", -1, "Rambuteau", ["vetement"], 80],
      ["Celio Men & Women", "mode", -1, "Rambuteau", ["vetement"], 30],
      ["Bexley", "mode", -1, "Lescot", ["chaussure", "vetement"], 90],
      ["Claudie Pierlot", "mode", -1, "Rambuteau", ["vetement"], 120],
      ["Body'Minute", "beaute", -1, "Berger", ["soin"], 25],
      ["Zara Woman", "mode", -2, "Berger", ["vetement"], 40],
      ["Pharmacie du Forum des Halles", "sante", -2, "Rambuteau", ["sante", "soin"], 12],
      ["Franck Provost", "beaute", -2, "Lescot", ["coiffure"], 35],
      ["Monoprix", "alimentation", -2, "Rambuteau", ["alimentaire", "vetement", "maison"], 25],
      ["Darty", "tech", -2, "Place Carrée", ["ordinateur", "audio", "telephone", "electromenager"], 50],
      ["Comptoir des Cotonniers", "mode", -2, "Rambuteau", ["vetement"], 90],
      ["Biotech USA", "sport", -2, "Lescot", ["sport"], 30],
      ["Bershka", "mode", -3, "Place Carrée", ["vetement"], 25],
      ["Stradivarius", "mode", -3, "Place Carrée", ["vetement"], 25],
      ["Etam", "mode", -3, "Rambuteau", ["lingerie", "vetement"], 25],
      ["Photomaton", "services", -3, "Rambuteau", ["photo"], 6],
      ["Intersport", "sport", -3, "Lescot", ["chaussure", "sport", "vetement"], 45],
      ["Sephora", "beaute", -3, "Berger", ["parfum", "maquillage", "soin"], 35],
      ["Free", "tech", -3, "Berger", ["telephone"], 20],
      ["SFR", "tech", -3, "Berger", ["telephone"], 20],
      ["Adopt", "beaute", -3, "Berger", ["parfum"], 20],
      ["Alain Afflelou", "sante", -3, "Berger", ["lunettes"], 90],
      ["Bleu Libellule", "beaute", -3, "Lescot", ["coiffure", "soin"], 20],
      ["Calzedonia", "mode", -3, "Berger", ["vetement", "lingerie"], 20],
      ["Claire's", "mode", -3, "Rambuteau", ["bijoux"], 15],
      ["Cleor", "mode", -3, "Lescot", ["bijoux"], 60],
      ["Courir", "sport", -3, "Marguerite de Navarre", ["chaussure"], 70],
      ["Lego", "jouets", null, "", ["jouet"], 30]
    ],
    food: -3, parking: -3, atm: [0, -2],
    lifts: [
      { fr: "Ascenseurs desservant la galerie", en: "Lifts serving the mall", es: "Ascensores de la galería", d: { fr: "L’accessibilité de la galerie et la desserte des étages par ascenseurs sont signalées. L’emplacement exact de chaque ascenseur n’est pas détaillé dans les informations consultées.", en: "Step-free access and lifts to every level are reported. The exact position of each lift is not given in the information we checked.", es: "Se indica la accesibilidad y los ascensores a todas las plantas. La posición exacta de cada ascensor no figura en la información consultada." } },
      { fr: "Accès Porte Rambuteau", en: "Porte Rambuteau access", es: "Acceso Porte Rambuteau", d: { fr: "Un ascenseur à Porte Rambuteau est indiqué pour rejoindre le niveau -3 et la rue du Cinéma / Forum des Images.", en: "A lift at Porte Rambuteau is reported to reach level -3 and rue du Cinéma / Forum des Images.", es: "Se indica un ascensor en Porte Rambuteau para llegar a la planta -3 y a la rue du Cinéma / Forum des Images." } }
    ]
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
    food: 1, parking: 0, atm: [0, 1],
    lifts: [
      { fr: "Ascenseurs de la gare La Défense – sortie 6 « Coupole »", en: "La Défense station lifts – exit 6 “Coupole”", es: "Ascensores de la estación La Défense – salida 6 «Coupole»", d: { fr: "Accès PMR signalé officiellement. Depuis les ascenseurs de la gare, rejoindre le centre par le Parvis, entrée Porte de Paris.", en: "Officially reported step-free access. From the station lifts, reach the centre via the Parvis, Porte de Paris entrance.", es: "Acceso PMR indicado oficialmente. Desde los ascensores de la estación, llega al centro por el Parvis, entrada Porte de Paris." } },
      { fr: "Ascenseurs Porte de Rueil", en: "Porte de Rueil lifts", es: "Ascensores Porte de Rueil", d: { fr: "Accès au centre indiqué par Westfield, notamment depuis le parking (niveaux 1 et 2). Vérifiez l’accès le jour de votre visite.", en: "Access reported by Westfield, including from the car park (levels 1 and 2). Check access on the day of your visit.", es: "Acceso indicado por Westfield, sobre todo desde el aparcamiento (plantas 1 y 2). Comprueba el acceso el día de tu visita." } }
    ]
  },
  lpd: {
    name: "Westfield La Part-Dieu", city: "Lyon 3e", lat: 45.7610, lon: 4.8560,
    url: "https://www.westfield.com/fr/france/lapartdieu/boutiques",
    floors: [0, 1, 2], entry: 0,
    stores: [
      ["Galeries Lafayette", "mode", 0, "Vert", ["vetement", "parfum", "maquillage", "maison"], 60],
      ["La Grande Pharmacie de la Part-Dieu", "sante", 0, "Vert", ["sante", "soin"], 12],
      ["Grand Optical", "sante", 0, "Jaune", ["lunettes"], 90],
      ["Jimmy Fairly", "sante", 0, "Vert", ["lunettes"], 100],
      ["Edji", "mode", 0, "Orange", ["vetement"], 50],
      ["L'Atelier d'Amaya", "mode", 0, "Bleu", ["bijoux"], 40],
      ["Fnac", "tech", 1, "Jaune", ["livre", "audio", "ordinateur", "jeuvideo", "telephone"], 40],
      ["Alain Afflelou", "sante", 1, "Vert", ["lunettes"], 90],
      ["Espace SFR", "tech", 1, "Vert et Orange", ["telephone"], 20],
      ["Parfois", "mode", 1, "Jaune", ["bijoux", "vetement"], 20],
      ["La Boutique du Coiffeur", "beaute", 1, "Vert", ["coiffure", "soin"], 20],
      ["Carrefour", "alimentation", 2, "Jaune", ["alimentaire", "maison"], 30],
      ["Krys", "sante", 2, "Orange", ["lunettes"], 90],
      ["Franck Provost", "beaute", 2, "Jaune", ["coiffure"], 35],
      ["John Reed Fitness", "sport", 2, "Bleu", ["sport"], 30],
      ["Mister Minit", "services", 2, "Bleu", ["cles"], 15],
      ["Générale d'Optique", "sante", 2, "Jaune", ["lunettes"], 80],
      ["Actueyes", "sante", 2, "Vert", ["lunettes"], 80],
      ["Apple Store", "tech", null, "", ["telephone", "ordinateur", "audio"], 80],
      ["Zara", "mode", null, "", ["vetement", "chaussure"], 35],
      ["Primark", "mode", null, "", ["vetement"], 25],
      ["Sephora", "beaute", null, "", ["parfum", "maquillage", "soin"], 35],
      ["Decathlon", "sport", null, "", ["sport", "chaussure", "vetement"], 35],
      ["Uniqlo", "mode", null, "", ["vetement"], 30]
    ],
    food: 2, parking: 0, atm: [0]
  },
  tdp: {
    name: "Les Terrasses du Port", city: "Marseille 2e", lat: 43.3072, lon: 5.3653,
    url: "https://www.lesterrassesduport.com",
    floors: [], entry: null,
    stores: [
      ["Printemps", "mode", null, "", ["vetement", "parfum", "maquillage"], 60], ["Sephora", "beaute", null, "", ["parfum", "maquillage", "soin"], 35],
      ["Sandro", "mode", null, "", ["vetement"], 150], ["Maje", "mode", null, "", ["vetement"], 150], ["The Kooples", "mode", null, "", ["vetement"], 150],
      ["ba&sh", "mode", null, "", ["vetement"], 150], ["Jonak", "mode", null, "", ["chaussure"], 90], ["Rituals", "beaute", null, "", ["soin", "maison"], 25],
      ["Lush", "beaute", null, "", ["soin"], 20], ["L'Occitane en Provence", "beaute", null, "", ["soin", "parfum"], 30], ["Marionnaud", "beaute", null, "", ["parfum"], 40],
      ["Stradivarius", "mode", null, "", ["vetement"], 25], ["Skechers", "sport", null, "", ["chaussure"], 70], ["Sergent Major", "jouets", null, "", ["vetement"], 30],
      ["Superdry", "mode", null, "", ["vetement"], 60], ["Swarovski", "mode", null, "", ["bijoux"], 80]
    ],
    food: null, parking: null, atm: []
  }
};

/* Autres grands centres de France : coordonnées approximatives, magasins pas encore intégrés */
[["4t2", "Westfield Parly 2", "Le Chesnay", 48.8268, 2.1198], ["ve2", "Westfield Vélizy 2", "Vélizy-Villacoublay", 48.7826, 2.2190], ["ro2", "Westfield Rosny 2", "Rosny-sous-Bois", 48.8825, 2.4805], ["cse", "Westfield Carré Sénart", "Lieusaint", 48.6037, 2.5530], ["bep", "Belle Épine", "Thiais", 48.7570, 2.3940], ["cso", "Créteil Soleil", "Créteil", 48.7790, 2.4580], ["vde", "Val d'Europe", "Serris", 48.8540, 2.7840], ["aer", "Aéroville", "Tremblay-en-France", 48.9900, 2.5170], ["opa", "O'Parinor", "Aulnay-sous-Bois", 48.9560, 2.4950], ["bgr", "Beaugrenelle", "Paris 15e", 48.8487, 2.2820], ["ev2", "Évry 2", "Évry-Courcouronnes", 48.6260, 2.4330], ["arc", "Les Arcades", "Noisy-le-Grand", 48.8420, 2.5530],
 ["eur", "Westfield Euralille", "Lille", 50.6370, 3.0730], ["v2", "V2", "Villeneuve-d'Ascq", 50.6430, 3.1330], ["con", "Confluence", "Lyon 2e", 45.7410, 4.8180], ["cds", "Carré de Soie", "Vaulx-en-Velin", 45.7650, 4.9210], ["glt", "Grand Littoral", "Marseille 15e", 43.3640, 5.3470], ["pol", "Polygone", "Montpellier", 43.6080, 3.8850], ["ody", "Odysseum", "Montpellier", 43.6040, 3.9190], ["nie", "Nice Étoile", "Nice", 43.7020, 7.2680], ["cap", "Cap 3000", "Saint-Laurent-du-Var", 43.6600, 7.1980], ["pri", "Polygone Riviera", "Cagnes-sur-Mer", 43.6730, 7.1600], ["gva", "Grand Var", "La Valette-du-Var", 43.1330, 5.9860], ["mer", "Mériadeck", "Bordeaux", 44.8380, -0.5880], ["bla", "Blagnac", "Blagnac (Toulouse)", 43.6475, 1.3765], ["ssg", "Espace Saint-Georges", "Toulouse", 43.6010, 1.4500], ["atl", "Atlantis", "Saint-Herblain (Nantes)", 47.2250, -1.6300], ["alm", "Alma", "Rennes", 48.0870, -1.6770], ["riv", "Rivetoile", "Strasbourg", 48.5730, 7.7600], ["pdh", "Place des Halles", "Strasbourg", 48.5870, 7.7450], ["toi", "La Toison d'Or", "Dijon", 47.3530, 5.0430], ["sse", "Saint-Sever", "Rouen", 49.4330, 1.0880], ["mus", "Muse", "Metz", 49.1080, 6.1800], ["ssb", "Saint-Sébastien", "Nancy", 48.6880, 6.1800], ["jau", "Centre Jaude", "Clermont-Ferrand", 45.7750, 3.0820], ["gpl", "Grand'Place", "Échirolles (Grenoble)", 45.1600, 5.7280]]
  .forEach(([id, name, city, lat, lon]) => { MALLS[id] = { name, city, lat, lon, floors: [], entry: null, stores: [], food: null, parking: null, atm: [], soon: true }; });

const CITIES = [["Paris", 48.8566, 2.3522], ["Lyon", 45.764, 4.8357], ["Marseille", 43.2965, 5.3698], ["Lille", 50.6292, 3.0573], ["Bordeaux", 44.8378, -0.5792], ["Toulouse", 43.6047, 1.4442], ["Nantes", 47.2184, -1.5536], ["Nice", 43.7102, 7.262], ["Montpellier", 43.6108, 3.8767], ["Strasbourg", 48.5734, 7.7521], ["Rennes", 48.1173, -1.6778], ["Rouen", 49.4432, 1.0999], ["Dijon", 47.322, 5.0415], ["Metz", 49.1193, 6.1757], ["Nancy", 48.6921, 6.1844], ["Grenoble", 45.1885, 5.7245], ["Clermont-Ferrand", 45.7772, 3.087], ["Toulon", 43.1242, 5.928]];

/* Mots du quotidien → tags produits */
const PRODUCTS = {
  chaussure: ["chaussure", "chaussures", "basket", "baskets", "sneaker", "sneakers", "running", "crampon", "crampons", "shoes", "trainers", "zapato", "zapatos", "zapatilla", "zapatillas"],
  vetement: ["vetement", "vetements", "pantalon", "jean", "jeans", "robe", "tshirt", "t-shirt", "tee-shirt", "pull", "sweat", "veste", "chemise", "jupe", "manteau", "haut", "short", "clothes", "trousers", "dress", "jacket", "shirt", "ropa", "pantalon", "vestido", "camiseta"],
  lingerie: ["lingerie", "soutien-gorge", "pyjama", "culotte"],
  parfum: ["parfum", "parfums", "eau de toilette", "perfume", "perfumes"],
  maquillage: ["maquillage", "rouge a levres", "mascara", "fond de teint", "vernis", "makeup", "lipstick"],
  soin: ["creme", "soin", "soins", "huile", "savon", "shampoing", "skincare", "cream"],
  telephone: ["telephone", "smartphone", "portable", "forfait", "mobile", "coque", "phone"],
  ordinateur: ["ordinateur", "pc", "laptop", "tablette", "computer", "tablet", "clavier", "souris"],
  audio: ["casque", "ecouteurs", "enceinte", "headphones", "earbuds", "speaker"],
  jeuvideo: ["console", "jeu video", "jeux video", "manette", "gaming", "video game"],
  livre: ["livre", "livres", "manga", "bd", "roman", "book", "books", "libro", "libros"],
  loisir: ["loisir", "papeterie", "carnet", "dessin", "peinture"],
  jouet: ["jouet", "jouets", "figurine", "peluche", "toy", "toys"],
  maison: ["deco", "decoration", "coussin", "bougie", "meuble", "vaisselle", "mug", "home"],
  cadeau: ["cadeau", "gift"],
  alimentaire: ["courses", "nourriture", "snack", "boisson", "epicerie", "food", "groceries"],
  sante: ["pharmacie", "farmacia", "medicament", "medicaments", "doliprane", "parapharmacie", "pharmacy", "medicine"],
  coiffure: ["coiffeur", "coiffure", "coupe", "cheveux", "hairdresser"],
  photo: ["photo d'identite", "photo identite", "photomaton", "photo"],
  sport: ["sport", "ballon", "fitness", "velo", "maillot", "gourde", "football"],
  lunettes: ["lunettes", "lentilles", "optique", "opticien", "glasses", "gafas"],
  bijoux: ["bijou", "bijoux", "montre", "collier", "bague", "jewellery", "jewelry", "watch"],
  cles: ["cle", "cles", "double de cle", "cordonnerie", "keys"],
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
  wc: { fr: "Toilettes", en: "Toilets", es: "Aseos", words: ["toilette", "toilettes", "wc", "toilet", "toilets", "restroom", "aseo", "aseos", "bano"], glyph: "WC", minutes: 5 },
  food: { fr: "Restauration", en: "Food court", es: "Restauración", words: ["restaurant", "restauration", "manger", "food", "eat", "cafe", "dejeuner", "restaurante", "comer"], glyph: "R", minutes: 25, spend: 15 },
  atm: { fr: "Distributeur", en: "Cash machine", es: "Cajero", words: ["distributeur", "dab", "retrait", "atm", "cash", "billets", "cajero"], glyph: "€", minutes: 2 },
  parking: { fr: "Parking", en: "Car park", es: "Aparcamiento", words: ["parking", "voiture", "car park", "car", "aparcamiento", "coche"], glyph: "P", minutes: 0 },
  info: { fr: "Accueil", en: "Information", es: "Información", words: ["accueil", "information", "info", "aide", "help"], glyph: "i", minutes: 3 },
  lift: { fr: "Ascenseur", en: "Lift", es: "Ascensor", words: ["ascenseur", "lift", "elevator"], glyph: "A", minutes: 0 }
};

/* ----- Plan de démonstration (unités : 1 = 0,25 m) ----- */
const MAP_W = 1000, MAP_H = 670;
const VX = [200, 500, 800];            // couloirs verticaux
const VY = [100, 200, 320, 440, 540];  // croisements
const HX = [60, 200, 350, 500, 650, 800, 940]; // couloir principal (y = 320)
const SLOT_Y = [100, 200, 440, 540];
/* Emplacements de boutiques : couloir x, croisement y, côté */
const SLOTS = [];
VX.forEach(x => SLOT_Y.forEach(y => ["L", "R"].forEach(side => SLOTS.push({ x, y, side }))));
/* Liaisons verticales, identiques à chaque niveau */
const CONNECTORS = [
  { id: "liftA", kind: "lift", x: 350, y: 320, fr: "Ascenseur A", en: "Lift A", es: "Ascensor A", frArt: "l’ascenseur A", esArt: "el ascensor A" },
  { id: "liftB", kind: "lift", x: 940, y: 320, fr: "Ascenseur B", en: "Lift B", es: "Ascensor B", frArt: "l’ascenseur B", esArt: "el ascensor B" },
  { id: "esc", kind: "escalator", x: 650, y: 320, fr: "Escalator", en: "Escalator", es: "Escalera mecánica", frArt: "l’escalator", enArt: "the escalator", esArt: "la escalera mecánica" },
  { id: "stairs", kind: "stairs", x: 500, y: 100, fr: "Escaliers", en: "Stairs", es: "Escaleras", frArt: "les escaliers", enArt: "the stairs", esArt: "las escaleras" }
];
/* Services fixes par niveau (démo) */
function servicePoints(mall) {
  const pts = [];
  if (!mall.floors.length) return pts;
  mall.floors.forEach(f => {
    pts.push({ kind: "wc", f, x: 200, y: 320 });
    if (mall.atm.includes(f)) pts.push({ kind: "atm", f, x: 500, y: 320 });
    if (f === mall.entry) pts.push({ kind: "info", f, x: 60, y: 320 });
    if (f === mall.food) pts.push({ kind: "food", f, x: 800, y: 320 });
    if (f === mall.parking) pts.push({ kind: "parking", f, x: f === mall.entry ? 500 : 60, y: f === mall.entry ? 540 : 320 });
  });
  return pts;
}

/* Articles suggérés et prix indicatifs : catalogue de démonstration repris de la version précédente, non relié aux stocks ni aux prix réels */
const PRODUCT_CATALOG={
 "Fnac":[["Livre / manga (sélection)",12.99,"Culture"],["Manette filaire compatible PC",24.99,"Gaming"],["Casque audio entrée de gamme",39.99,"Audio"],["Enceinte Bluetooth compacte",49.99,"Audio"],["Manette sans fil",69.99,"Gaming"]],
 "Micromania":[["Jeu vidéo en promotion (sélection)",19.99,"Gaming"],["Carte cadeau",25,"Gaming"],["Manette filaire",29.99,"Gaming"],["Accessoire gaming",39.99,"Gaming"]],
 "Apple Store":[["Câble USB-C",25,"Accessoire"],["Adaptateur secteur USB-C",25,"Accessoire"],["AirTag",35,"Accessoire"],["Coque iPhone (sélection)",49,"Accessoire"]],
 "Darty":[["Souris sans fil",14.99,"Informatique"],["Clavier compact",24.99,"Informatique"],["Écouteurs filaires",19.99,"Audio"],["Casque Bluetooth entrée de gamme",39.99,"Audio"]],
 "Nike":[["Chaussettes de sport",12.99,"Sport"],["T-shirt de sport",24.99,"Vêtement"],["Short de sport",29.99,"Vêtement"],["Sac de sport",39.99,"Accessoire"]],
 "Adidas":[["Chaussettes de sport",12.99,"Sport"],["T-shirt de sport",24.99,"Vêtement"],["Short de sport",29.99,"Vêtement"],["Sac de sport",39.99,"Accessoire"]],
 "Intersport":[["Gourde de sport",9.99,"Sport"],["Chaussettes de sport",9.99,"Sport"],["Ballon de football",19.99,"Football"],["Sac de sport",29.99,"Accessoire"]],
 "Decathlon":[["Gourde",5.99,"Sport"],["Chaussettes de sport",7.99,"Sport"],["Ballon de football",15.99,"Football"],["Sac de sport",19.99,"Accessoire"]],
 "H&M":[["T-shirt basique",9.99,"Vêtement"],["Débardeur",7.99,"Vêtement"],["Chemise (sélection)",19.99,"Vêtement"],["Pantalon (sélection)",29.99,"Vêtement"]],
 "Bershka":[["T-shirt (sélection)",12.99,"Vêtement"],["Débardeur (sélection)",9.99,"Vêtement"],["Haut (sélection)",19.99,"Vêtement"],["Pantalon (sélection)",29.99,"Vêtement"]],
 "Uniqlo":[["T-shirt basique",14.90,"Vêtement"],["Chaussettes",4.90,"Vêtement"],["Sac bandoulière",19.90,"Accessoire"],["Sweat (sélection)",39.90,"Vêtement"]],
 "Zara":[["T-shirt (sélection)",15.95,"Vêtement"],["Accessoire (sélection)",12.95,"Accessoire"],["Chemise (sélection)",29.95,"Vêtement"]],
 "Sephora":[["Masque visage",5.99,"Beauté"],["Vernis (sélection)",9.99,"Beauté"],["Rouge à lèvres (sélection)",14.99,"Maquillage"],["Eau de parfum (format voyage)",24.99,"Parfum"]],
 "Kiko Milano":[["Crayon pour les yeux",4.99,"Maquillage"],["Vernis à ongles",3.99,"Beauté"],["Mascara (sélection)",9.99,"Maquillage"],["Rouge à lèvres",11.99,"Maquillage"]],
 "Pop Mart":[["Mini figurine (série sélectionnée)",14.99,"Collection"],["Blind box (série sélectionnée)",19.99,"Collection"],["Figurine (sélection)",29.99,"Collection"]],
 "Lego Store":[["Petit set LEGO",9.99,"Jouet"],["Set LEGO (sélection)",19.99,"Jouet"],["Set LEGO (sélection)",29.99,"Jouet"]],
 "Cultura":[["Carnet",4.99,"Papeterie"],["Roman (sélection)",8.99,"Livre"],["Manga (tome)",7.20,"Livre"],["Kit créatif",14.99,"Loisir"]],
 "Aroma-Zone":[["Huile végétale (format découverte)",4.90,"Soin"],["Savon (sélection)",3.90,"Soin"],["Huile essentielle (sélection)",5.90,"Soin"]],
 "Maisons du Monde":[["Bougie (sélection)",7.99,"Déco"],["Mug",5.99,"Maison"],["Coussin (sélection)",14.99,"Déco"]],
 "Auchan":[["Gourde",5.99,"Accessoire"],["Snack / encas",2.99,"Alimentaire"],["Cahier",2.49,"Papeterie"]]
};
