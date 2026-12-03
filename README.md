# Where Mall

**Le centre commercial, accessible à tous.** Application web (HTML/CSS/JavaScript, sans serveur) qui guide une personne depuis chez elle jusqu’au centre commercial, puis à l’intérieur jusqu’au magasin, étage par étage.

Site en ligne : https://zohaib-95.github.io/where-mall/

## Fonctionnalités

| Onglet | Ce qu’il fait |
|---|---|
| **Compte** | Prénom, e-mail facultatif, tranche d’âge (enfant, adolescent, adulte, senior, « je préfère ne pas le dire »), langue (FR/EN/ES), besoins d’accessibilité, taille du texte, contraste élevé, voix, vibrations, navigation simplifiée, emplacement de la voiture. Tout reste dans le navigateur. |
| **Centre** | Choix du centre (recherche, centres les plus proches). **Plan intérieur réel** tiré d’OpenStreetMap : contour, couloirs, zones, boutiques à leur emplacement, escalators, escaliers, ascenseurs, entrées, toilettes, accueil. Changement d’étage, zoom, déplacement, pincement. Fiche magasin (catégorie, étage, horaires, site, téléphone, accessibilité). Bilan des données : ce qui est cartographié et **ce qui manque**. |
| **Besoins** | Recherche par produit (« Nike Air Max »), marque, magasin, catégorie, restaurant ou service. Les résultats sont surlignés sur le plan et localisables. Liste d’arrêts avec priorité et budget par magasin, temps disponible, budget maximum, nombre de magasins, temps par magasin, point de départ (entrées réelles ou ma position). |
| **GPS** | Grande carte, position GPS en direct, cap, boussole, recentrage, zoom. Itinéraire **à pied, à vélo, en voiture** (consignes rue par rue, recalcul) et **en transports en commun** directement dans l’application (lignes de métro/RER/bus avec leurs couleurs, arrêts, horaires temps réel, correspondances, marche, alertes). À l’arrivée : « Continuer à l’intérieur ». |
| **Parcours** | Navigation intérieure : ordre optimisé des arrêts (vrais temps de marche entre étages), distances et temps entre les boutiques, consignes pas à pas (« Tournez à gauche au niveau de Fnac », « Prenez l’escalator pour monter au niveau -1 », « Fnac se trouve sur votre droite »), suivi de la progression, recalcul si l’on s’écarte, temps et budget restants, dépenses. |

### Localisation à l’intérieur (sans simulation)
Le GPS est peu fiable dans un bâtiment. Where Mall utilise uniquement de vraies sources, toujours indiquées à l’écran :
1. **QR codes de repérage** : la page `qr.html?mall=<id>` génère des QR codes à imprimer pour chaque entrée, ascenseur (par étage) et accueil cartographiés. Scanné avec l’appareil photo du téléphone, le code ouvre Where Mall avec la position exacte. Il peut aussi être scanné dans l’application (BarcodeDetector, ou jsQR chargé à la demande).
2. **« Je suis ici »** : l’utilisateur touche sa position sur le plan, ou indique le magasin devant lequel il se trouve.
3. **Compteur de pas** : l’accéléromètre détecte les pas ; chaque pas fait avancer la position le long de l’itinéraire (estimation, affichée comme telle).
4. **GPS** : utilisé seulement si sa précision est meilleure que 25 m.

Balises Bluetooth et positionnement Wi-Fi : un site web ne peut pas les lire (les navigateurs n’y donnent pas accès). Ils demanderaient une application native (iOS/Android) et du matériel installé dans le centre (par exemple IndoorAtlas, Pointr, Apple Indoor Maps). La structure actuelle (positions en mètres par étage) est prête à recevoir ces sources.

### Accessibilité
- **Fauteuil roulant** : seuls les ascenseurs et rampes cartographiés sont utilisés ; si aucun itinéraire accessible n’existe dans les données, l’application le dit au lieu d’en inventer un. Un ascenseur marqué `wheelchair=no` est exclu.
- **Mobilité réduite** : pas d’escaliers ni d’escalators, vitesse réduite, moins de changements d’étage.
- **Malvoyant** : texte agrandi et contraste élevé. **Non-voyant** : consignes vocales, zones `aria-live`, boutons étiquetés, pas d’escalator. **Malentendant** : consignes écrites bien visibles et vibrations.
- **Navigation simplifiée** (proposée aux seniors, jamais imposée) : grandes consignes, plan centré.
- Lien « Aller au contenu », navigation au clavier, contrastes vérifiés.

## API et données utilisées (aucune clé nécessaire)

| Service | Usage | Clé |
|---|---|---|
| API OpenStreetMap 0.6 (`api.openstreetmap.org`) puis Overpass (`overpass-api.de`, `overpass.kumi.systems`) | Données intérieures des centres (gardées 7 jours dans le navigateur) | Non |
| OpenFreeMap (`tiles.openfreemap.org`) + MapLibre GL 4.7.1 | Carte extérieure 3D | Non |
| Tuiles OpenStreetMap + Leaflet 1.9.4 | Carte extérieure 2D si le navigateur n’a pas WebGL | Non |
| OSRM (`routing.openstreetmap.de`) | Itinéraires à pied, à vélo, en voiture | Non |
| Transitous (`api.transitous.org`) | Transports en commun (données ouvertes dont Île-de-France Mobilités, temps réel) | Non |
| jsQR, qrcode-generator (unpkg) | Lecture et création de QR codes | Non |

Ces services sont gratuits et communautaires : merci de ne pas les surcharger. Pour un usage à grande échelle, il faudra héberger ses propres serveurs (OSRM, MOTIS/Transitous, tuiles) ou passer par des offres payantes.

**Si vous ajoutez une API à clé** (par exemple PRIM d’Île-de-France Mobilités ou OpenRouteService) : ne mettez jamais la clé dans ce dépôt public. Passez par un petit relais côté serveur (Cloudflare Worker, fonction Netlify…) qui garde la clé secrète et appelle l’API à la place du navigateur.

## Limites connues
- **La qualité du plan dépend d’OpenStreetMap.** Forum des Halles : plan intérieur détaillé sur 6 niveaux. O’Parinor : seulement le contour et une vingtaine de boutiques, sans niveaux ; l’itinéraire y est approximatif et les enseignes non cartographiées sont listées. Les plans officiels des centres sont protégés : ils ne sont pas copiés.
- Les marques vendues par un magasin sont des **déductions** (« susceptible de vendre ») à confirmer sur place ; il n’y a pas de stocks en temps réel.
- L’état des ascenseurs et escalators n’est pas connu (sauf alertes transports fournies par Transitous).
- Le compteur de pas est une estimation : recaler régulièrement avec un QR code ou « Je suis ici ».

## Ajouter un centre
1. Dans `data.js`, ajouter une entrée à `MALLS` : nom, ville, latitude, longitude, `bbox: [ouest, sud, est, nord]` qui englobe le bâtiment, et si possible la liste officielle des enseignes `[nom, catégorie, niveau ou null, zone, tags]`.
2. Pour un plan précis, cartographier l’intérieur dans OpenStreetMap (schéma *Simple Indoor Tagging* : `indoor=room/corridor/area`, `level=*`, `highway=steps` + `conveying=*` pour les escalators, `highway=elevator`, `door=*`, `entrance=*`, `shop=*`). L’application l’utilise automatiquement.
3. Outils de vérification : `tools/osm-inspect.html?bbox=…` et `tools/osm-model.html?id=…&lat=…&lon=…&bbox=…`.

## Mettre en ligne
Le site est servi par GitHub Pages depuis la branche `main` (dossier racine) :
1. Pousser les fichiers sur `main` du dépôt `zohaib-95/where-mall`.
2. Dans GitHub : **Settings → Pages → Branch : main / (root) → Save** (déjà fait).
3. Attendre 1 à 2 minutes, puis ouvrir https://zohaib-95.github.io/where-mall/ (Ctrl + Maj + R pour forcer le rechargement).

## Structure
`index.html` · `style.css` · `data.js` (centres, catégories, vocabulaire) · `i18n.js` (textes FR/EN/ES) · `indoor.js` (lecture OSM, grille, itinéraire intérieur, consignes) · `imap.js` (plan intérieur SVG) · `ipos.js` (QR codes, pas, GPS intérieur) · `engine.js` (recherche, parcours optimisé) · `street.js` (GPS extérieur, transports) · `app.js` (interface) · `qr.html` (QR codes à imprimer).

Données © les contributeurs OpenStreetMap (ODbL).
