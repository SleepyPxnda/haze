export const productIconKeys = [
  'apple', 'banana', 'cherry', 'grape', 'citrus', 'carrot', 'leafy-green', 'salad', 'sprout',
  'croissant', 'sandwich', 'wheat', 'cookie', 'donut', 'cake-slice',
  'milk', 'cheese', 'egg', 'beef', 'ham', 'drumstick', 'fish', 'shrimp', 'pizza', 'snowflake', 'ice-cream-cone',
  'bean', 'nut', 'soup', 'cooking-pot', 'utensils', 'can', 'vegan', 'popcorn', 'candy', 'lollipop',
  'coffee', 'cup-soda', 'glass-water', 'beer', 'wine', 'bottle-wine',
  'toilet', 'spray-can', 'soap-dispenser-droplet', 'washing-machine', 'brush-cleaning', 'trash', 'lightbulb', 'battery', 'toothbrush', 'bath', 'shirt', 'baby', 'pill', 'paw-print', 'flower-2', 'gift', 'newspaper',
] as const

export type ProductIconKey = typeof productIconKeys[number]

export const neutralProductIcon = 'shopping-basket'

export type ShownProductIcon = ProductIconKey | typeof neutralProductIcon

export interface ProductIconOption {
  key: ProductIconKey
  label: string
  keywords: string[]
}

export interface ProductIconGroup {
  label: string
  icons: ProductIconOption[]
}

export const productIconGroups: ProductIconGroup[] = [
  {
    label: 'Obst und Gemüse',
    icons: [
      { key: 'apple', label: 'Apfel', keywords: ['Apfel', 'Äpfel', 'Birne', 'Obst', 'Quitte', 'Granatapfel', 'Granatäpfel', 'Pfirsich', 'Nektarine', 'Aprikose', 'Mango', 'Kiwi', 'Melone', 'Avocado', 'Feige'] },
      { key: 'banana', label: 'Banane', keywords: ['Banane'] },
      { key: 'cherry', label: 'Kirsche', keywords: ['Kirsche', 'Beere', 'Erdbeer', 'Himbeer', 'Heidelbeer', 'Blaubeer', 'Brombeer', 'Johannisbeer', 'Preiselbeer', 'Pflaume', 'Zwetschge'] },
      { key: 'grape', label: 'Trauben', keywords: ['Traube', 'Weintraube', 'Rosine', 'Sultanine'] },
      { key: 'citrus', label: 'Zitrusfrucht', keywords: ['Zitrone', 'Orange', 'Limette', 'Mandarine', 'Clementine', 'Grapefruit', 'Pampelmuse', 'Apfelsine', 'Ananas', 'Ingwer'] },
      { key: 'carrot', label: 'Karotte', keywords: ['Karotte', 'Möhre', 'Rübe', 'Gemüse', 'Suppengrün', 'Tomate', 'Paprika', 'Kartoffel', 'Zwiebel', 'Knoblauch', 'Kürbis', 'Rettich', 'Radieschen', 'Pastinake', 'Rote Bete', 'Aubergine', 'Sellerie', 'Peperoni', 'Pilze', 'Champignon'] },
      { key: 'leafy-green', label: 'Blattgemüse', keywords: ['Spinat', 'Kohl', 'Mangold', 'Pesto', 'Basilikum', 'Wirsing', 'Brokkoli', 'Lauch', 'Porree', 'Fenchel', 'Spargel', 'Zucchini', 'Pak Choi', 'Rosenkohl', 'Kohlrabi', 'Blumenkohl'] },
      { key: 'salad', label: 'Salat', keywords: ['Salat', 'Rucola', 'Gurke', 'Feldsalat', 'Kartoffelsalat', 'Nudelsalat', 'Krautsalat', 'Salatgurke', 'Salatmischung', 'Tomatensalat', 'Dressing'] },
      { key: 'sprout', label: 'Kräuter', keywords: ['Kräuter', 'Petersilie', 'Schnittlauch', 'Dill', 'Minze', 'Koriander', 'Kresse', 'Sprossen', 'Rosmarin', 'Thymian', 'Oregano', 'Majoran', 'Salbei', 'Blumenerde'] },
    ],
  },
  {
    label: 'Backwaren',
    icons: [
      { key: 'croissant', label: 'Croissant', keywords: ['Croissant', 'Brötchen', 'Semmel', 'Hörnchen', 'Brezel', 'Laugenstange', 'Laugengebäck', 'Baguette', 'Ciabatta', 'Franzbrötchen', 'Milchbrötchen', 'Rosinenbrötchen', 'Knoblauchbaguette', 'Kräuterbaguette'] },
      { key: 'sandwich', label: 'Brot', keywords: ['Brot', 'Toast', 'Sandwich', 'Knäckebrot', 'Zwieback', 'Vollkornbrot', 'Buttertoast', 'Körnerbrot', 'Kartoffelbrot', 'Roggenbrot', 'Dinkelbrot', 'Brotaufstrich', 'Butterbrot'] },
      { key: 'wheat', label: 'Getreide', keywords: ['Mehl', 'Getreide', 'Weizen', 'Dinkel', 'Roggen', 'Hafer', 'Haferflocken', 'Müsli', 'Cornflakes', 'Cerealien', 'Grieß', 'Couscous', 'Bulgur', 'Paniermehl', 'Semmelbrösel', 'Granola', 'Kleie', 'Hirse', 'Quinoa', 'Hefe', 'Backpulver', 'Speisestärke'] },
      { key: 'cookie', label: 'Keks', keywords: ['Keks', 'Cookie', 'Plätzchen', 'Butterkeks', 'Lebkuchen', 'Spekulatius', 'Waffel', 'Reiswaffel', 'Cracker', 'Zimtstern', 'Schokokeks', 'Haferkeks'] },
      { key: 'donut', label: 'Donut', keywords: ['Donut', 'Berliner', 'Krapfen'] },
      { key: 'cake-slice', label: 'Kuchen', keywords: ['Kuchen', 'Torte', 'Tortenguss', 'Muffin', 'Stollen', 'Strudel', 'Blätterteig', 'Kuchenglasur', 'Käsekuchen', 'Apfelkuchen', 'Schokokuchen', 'Schokoladenkuchen', 'Erdbeerkuchen', 'Apfelstrudel', 'Backmischung', 'Vanillezucker', 'Tiramisu', 'Zimtschnecke'] },
    ],
  },
  {
    label: 'Kühlung und Tiefkühl',
    icons: [
      { key: 'milk', label: 'Milch', keywords: ['Milch', 'Buttermilch', 'Hafermilch', 'Haferdrink', 'Sojadrink', 'Mandeldrink', 'Mandelmilch', 'Kokosmilch', 'Joghurt', 'Jogurt', 'Fruchtjoghurt', 'Erdbeerjoghurt', 'Kirschjoghurt', 'Sahne', 'Schmand', 'Crème fraîche', 'Kefir', 'Ayran', 'Skyr', 'Quark', 'Kräuterquark', 'Pudding', 'Milchreis'] },
      { key: 'cheese', label: 'Käse', keywords: ['Käse', 'Butter', 'Kräuterbutter', 'Margarine', 'Gouda', 'Emmentaler', 'Mozzarella', 'Parmesan', 'Feta', 'Camembert', 'Cheddar', 'Brie', 'Gorgonzola', 'Mascarpone', 'Ricotta', 'Halloumi', 'Edamer', 'Raclette', 'Frischkäse'] },
      { key: 'egg', label: 'Ei', keywords: ['Ei', 'Eier', 'Bio-Eier', 'Freilandeier', 'Hühnerei', 'Hühnereier', 'Eiweiß'] },
      { key: 'beef', label: 'Fleisch', keywords: ['Fleisch', 'Rind', 'Rindfleisch', 'Steak', 'Hackfleisch', 'Gehacktes', 'Mett', 'Gulasch', 'Braten', 'Lamm', 'Burger', 'Frikadelle', 'Rouladen', 'Kotelett', 'Hack'] },
      { key: 'ham', label: 'Schinken und Wurst', keywords: ['Schinken', 'Wurst', 'Würst', 'Schwein', 'Schweinefleisch', 'Salami', 'Speck', 'Bacon', 'Aufschnitt', 'Teewurst', 'Leberkäse', 'Mortadella', 'Kasseler'] },
      { key: 'drumstick', label: 'Geflügel', keywords: ['Geflügel', 'Hähnchen', 'Huhn', 'Hühner', 'Hühnchen', 'Pute', 'Truthahn', 'Ente', 'Chicken', 'Nuggets', 'Hähnchenfleisch', 'Putenfleisch', 'Putenwurst', 'Hähnchenschnitzel', 'Putenschnitzel', 'Hühnerfleisch'] },
      { key: 'fish', label: 'Fisch', keywords: ['Fisch', 'Lachs', 'Thunfisch', 'Forelle', 'Hering', 'Makrele', 'Kabeljau', 'Seelachs', 'Matjes', 'Sardine', 'Sardelle', 'Fischstäbchen', 'Räucherlachs', 'Sushi'] },
      { key: 'shrimp', label: 'Garnele', keywords: ['Garnele', 'Shrimp', 'Krabben', 'Scampi', 'Meeresfrüchte', 'Muscheln', 'Tintenfisch'] },
      { key: 'pizza', label: 'Pizza', keywords: ['Pizza', 'Tiefkühlpizza', 'Pizzateig', 'Pizzakäse', 'Flammkuchen'] },
      { key: 'snowflake', label: 'Tiefkühl', keywords: ['TK', 'Tiefkühl', 'Tiefkühlgemüse', 'Tiefkühlkost', 'Eiswürfel', 'Crushed Ice', 'Rahmspinat'] },
      { key: 'ice-cream-cone', label: 'Eis', keywords: ['Eis', 'Eiscreme', 'Speiseeis', 'Schokoladeneis', 'Schokoeis', 'Erdbeereis', 'Zitroneneis', 'Sorbet', 'Magnum', 'Eiswaffel'] },
    ],
  },
  {
    label: 'Vorrat und Süßes',
    icons: [
      { key: 'bean', label: 'Bohne', keywords: ['Bohne', 'Erbse', 'Linse', 'Kichererbse', 'Hummus', 'Edamame', 'Falafel'] },
      { key: 'nut', label: 'Nüsse', keywords: ['Nuss', 'Nüsse', 'Mandel', 'Erdnuss', 'Erdnüsse', 'Erdnussbutter', 'Erdnussflips', 'Walnuss', 'Walnüsse', 'Haselnuss', 'Haselnüsse', 'Cashew', 'Pistazie', 'Studentenfutter', 'Sonnenblumenkerne', 'Kürbiskerne', 'Pinienkerne', 'Sesam', 'Leinsamen', 'Chiasamen'] },
      { key: 'soup', label: 'Dampfende Schüssel', keywords: ['Suppe', 'Nudel', 'Spaghetti', 'Pasta', 'Penne', 'Fusilli', 'Farfalle', 'Tagliatelle', 'Makkaroni', 'Maccheroni', 'Lasagne', 'Tortellini', 'Ravioli', 'Gnocchi', 'Spätzle', 'Ramen', 'Brühe', 'Bouillon', 'Eintopf', 'Hühnersuppe', 'Tomatensuppe', 'Kartoffelsuppe', 'Gemüsebrühe', 'Hühnerbrühe', 'Rinderbrühe', 'Eiernudel'] },
      { key: 'cooking-pot', label: 'Kochtopf', keywords: ['Reis', 'Soße', 'Sauce', 'Kloß', 'Klöße', 'Knödel', 'Polenta', 'Püree', 'Kartoffelpüree', 'Passata', 'Tomatensoße', 'Tomatensauce', 'Bratensoße', 'Sojasoße', 'Sojasauce', 'Risotto', 'Kochbeutel', 'Kochcreme', 'Kartoffelklöße', 'Semmelknödel'] },
      { key: 'utensils', label: 'Besteck', keywords: ['Fertiggericht', 'Besteck', 'Gewürz', 'Salz', 'Pfeffer', 'Zucker', 'Öl', 'Essig', 'Senf', 'Ketchup', 'Tomatenketchup', 'Mayo', 'Mayonnaise', 'Remoulade', 'Curry', 'Zimt', 'Paprikapulver', 'Zwiebelpulver', 'Knoblauchpulver', 'Kräutersalz', 'Puderzucker', 'Sonnenblumenöl', 'Olivenöl', 'Pommes', 'Serviette', 'Balsamico'] },
      { key: 'can', label: 'Konserve', keywords: ['Dose', 'Konserve', 'Mais', 'Tomatenmark', 'Oliven', 'Sauerkraut', 'Kapern', 'Dosentomaten', 'Gewürzgurke', 'Essiggurke', 'Gehackte Tomaten', 'Passierte Tomaten', 'Geschälte Tomaten', 'Apfelmus', 'Zuckermais'] },
      { key: 'vegan', label: 'Vegan', keywords: ['Vegan', 'Vegetarisch', 'Tofu', 'Räuchertofu', 'Soja', 'Seitan', 'Tempeh', 'Veggie'] },
      { key: 'popcorn', label: 'Popcorn', keywords: ['Popcorn', 'Chips', 'Kartoffelchips', 'Flips', 'Salzstangen', 'Nachos', 'Snack', 'Tortillachips', 'Tortilla-Chips', 'Paprikachips', 'Salzbrezel', 'Knabbergebäck'] },
      { key: 'candy', label: 'Süßigkeit', keywords: ['Schokolade', 'Schoko', 'Bonbon', 'Praline', 'Gummibärchen', 'Fruchtgummi', 'Süßigkeit', 'Süßes', 'Riegel', 'Müsliriegel', 'Kaugummi', 'Marzipan', 'Nutella', 'Nougat', 'Nuss-Nougat-Creme', 'Nussnougatcreme', 'Lakritz', 'Honig', 'Marmelade', 'Konfitüre', 'Erdbeermarmelade', 'Kakao', 'Kuvertüre', 'Chocolate', 'Weingummi'] },
      { key: 'lollipop', label: 'Lutscher', keywords: ['Lutscher', 'Lolli'] },
    ],
  },
  {
    label: 'Getränke',
    icons: [
      { key: 'coffee', label: 'Heißgetränk', keywords: ['Kaffee', 'Espresso', 'Tee', 'Teebeutel', 'Cappuccino', 'Kaffeebohnen', 'Kaffeefilter', 'Kräutertee', 'Früchtetee', 'Pfefferminztee', 'Ingwertee', 'Kaffeepads', 'Kaffeekapseln', 'Trinkschokolade', 'Kaffeesahne', 'Fencheltee'] },
      { key: 'cup-soda', label: 'Softdrink', keywords: ['Cola', 'Limo', 'Limonade', 'Saft', 'Säfte', 'Orangensaft', 'Apfelsaft', 'Apfelschorle', 'Traubensaft', 'Tomatensaft', 'Zitronensaft', 'Multivitaminsaft', 'Fanta', 'Sprite', 'Eistee', 'Schorle', 'Sirup', 'Energy', 'Smoothie', 'Spezi', 'Zitronenlimonade'] },
      { key: 'glass-water', label: 'Wasser', keywords: ['Wasser', 'Mineralwasser', 'Sprudel'] },
      { key: 'beer', label: 'Bier', keywords: ['Bier', 'Pils', 'Weizenbier', 'Hefeweizen', 'Radler', 'Kölsch', 'Malzbier'] },
      { key: 'wine', label: 'Wein', keywords: ['Wein', 'Rotwein', 'Weißwein', 'Glühwein', 'Rosé', 'Riesling', 'Aperol'] },
      { key: 'bottle-wine', label: 'Flasche', keywords: ['Sekt', 'Prosecco', 'Champagner', 'Schnaps', 'Likör', 'Eierlikör', 'Wodka', 'Gin', 'Rum', 'Whisky', 'Whiskey', 'Flasche', 'Weinessig'] },
    ],
  },
  {
    label: 'Haushalt und Drogerie',
    icons: [
      { key: 'toilet', label: 'Toilette', keywords: ['Toilette', 'Toilettenpapier', 'Klopapier', 'WC', 'WC-Reiniger', 'WC-Stein', 'Toilettenreiniger', 'Feuchttücher'] },
      { key: 'spray-can', label: 'Spray', keywords: ['Spray', 'Deo', 'Deospray', 'Haarspray', 'Raumduft', 'Insektenspray', 'Parfüm'] },
      { key: 'soap-dispenser-droplet', label: 'Seife', keywords: ['Seife', 'Flüssigseife', 'Spülmittel', 'Handcreme', 'Creme', 'Sonnencreme', 'Bodylotion', 'Lotion', 'Desinfektionsmittel', 'Rasierschaum', 'Gesichtscreme', 'Serum', 'Spüli'] },
      { key: 'washing-machine', label: 'Waschmaschine', keywords: ['Waschmittel', 'Weichspüler', 'Waschpulver', 'Colorwaschmittel', 'Fleckenentferner', 'Fleckentferner', 'Spülmaschine', 'Spülmaschinentabs', 'Klarspüler', 'Entkalker', 'Waschmaschine', 'Geschirrtabs'] },
      { key: 'brush-cleaning', label: 'Putzen', keywords: ['Reiniger', 'Putz', 'Putzmittel', 'Schwamm', 'Schwämme', 'Lappen', 'Bürste', 'Besen', 'Wischtuch', 'Spültuch', 'Küchenrolle', 'Küchentücher', 'Küchenpapier', 'Essigreiniger', 'Glasreiniger', 'Badreiniger', 'Zitronenreiniger', 'Essigessenz', 'Scheuermilch', 'Staubsaugerbeutel', 'Staubtuch'] },
      { key: 'trash', label: 'Müll', keywords: ['Müll', 'Müllbeutel', 'Müllsäcke', 'Abfall', 'Biobeutel', 'Gefrierbeutel', 'Alufolie', 'Frischhaltefolie', 'Backpapier'] },
      { key: 'lightbulb', label: 'Glühbirne', keywords: ['Glühbirne', 'Lampe', 'Leuchtmittel', 'LED', 'Kerze', 'Teelicht', 'Streichhölzer', 'Feuerzeug', 'Grillanzünder', 'Grillkohle', 'Holzkohle'] },
      { key: 'battery', label: 'Batterie', keywords: ['Batterie', 'Akku', 'Knopfzelle'] },
      { key: 'toothbrush', label: 'Zahnbürste', keywords: ['Zahnbürste', 'Zahnpasta', 'Zahncreme', 'Zahnseide', 'Mundspülung', 'Mundwasser'] },
      { key: 'bath', label: 'Bad', keywords: ['Dusch', 'Duschgel', 'Shampoo', 'Spülung', 'Badesalz', 'Schaumbad', 'Badezusatz', 'Haargel', 'Haarkur', 'Rasierer', 'Rasierklingen', 'Wattestäbchen', 'Wattepads'] },
      { key: 'shirt', label: 'Kleidung', keywords: ['Shirt', 'Socken', 'Kleidung', 'Strumpfhose', 'Unterwäsche', 'Handschuhe'] },
      { key: 'baby', label: 'Baby', keywords: ['Baby', 'Windel', 'Schnuller', 'Babybrei', 'Babynahrung', 'Babymilch', 'Babygläschen', 'Kinderbrei', 'Milchpulver'] },
      { key: 'pill', label: 'Medizin', keywords: ['Tabletten', 'Medikament', 'Vitamin', 'Pflaster', 'Ibuprofen', 'Paracetamol', 'Aspirin', 'Hustensaft', 'Hustenbonbon', 'Nasenspray', 'Magnesium', 'Taschentücher', 'Tampons', 'Slipeinlagen', 'Kondome'] },
      { key: 'paw-print', label: 'Haustier', keywords: ['Katze', 'Hund', 'Katzenfutter', 'Hundefutter', 'Katzenstreu', 'Tierfutter', 'Vogelfutter', 'Fischfutter', 'Leckerli', 'Nassfutter', 'Trockenfutter'] },
      { key: 'flower-2', label: 'Blume', keywords: ['Blume', 'Blumenstrauß', 'Rosen', 'Tulpen', 'Orchidee', 'Pflanze', 'Dünger'] },
      { key: 'gift', label: 'Geschenk', keywords: ['Geschenk', 'Geschenkpapier', 'Gutschein', 'Grußkarte', 'Geburtstagskarte'] },
      { key: 'newspaper', label: 'Zeitung', keywords: ['Zeitung', 'Zeitschrift', 'Magazin', 'Buch', 'Briefmarken', 'Schreibblock', 'Notizblock', 'Druckerpapier'] },
    ],
  },
]

const umlautSpellings: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' }
const minimumLengthInsideWord = 4
const minimumLengthAtWordEnd = 3
const keywordsOnlyAtWordStart = new Set(['ente'])

function searchableText(text: string): string {
  return text
    .normalize('NFC')
    .toLocaleLowerCase('de')
    .replace(/[äöüß]/g, letter => umlautSpellings[letter] ?? letter)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ')
    .trim()
}

interface IconKeyword {
  key: ProductIconKey
  text: string
}

const iconKeywords: IconKeyword[] = productIconGroups.flatMap(group => group.icons.flatMap(icon => icon.keywords.map(keyword => ({
  key: icon.key,
  text: searchableText(keyword),
}))))

function keywordPosition(name: string, keyword: string): number {
  if (keywordsOnlyAtWordStart.has(keyword)) return ` ${name}`.lastIndexOf(` ${keyword}`)
  if (keyword.length >= minimumLengthInsideWord) return name.lastIndexOf(keyword)
  const start = keyword.length >= minimumLengthAtWordEnd ? '' : ' '
  return ` ${name} `.lastIndexOf(`${start}${keyword} `)
}

export function isProductIconKey(value: string | null | undefined): value is ProductIconKey {
  return productIconKeys.some(key => key === value)
}

export function deriveProductIcon(name: string): ShownProductIcon {
  const searchableName = searchableText(name)
  let best: { key: ProductIconKey, length: number, position: number } | null = null
  for (const { key, text } of iconKeywords) {
    const position = keywordPosition(searchableName, text)
    if (position === -1) continue
    if (best === null || text.length > best.length || (text.length === best.length && position > best.position)) {
      best = { key, length: text.length, position }
    }
  }
  return best?.key ?? neutralProductIcon
}

export function productIconFor(name: string, chosenIcon: string | null | undefined): ShownProductIcon {
  return isProductIconKey(chosenIcon) ? chosenIcon : deriveProductIcon(name)
}

export function productIconLabel(icon: ShownProductIcon): string {
  for (const group of productIconGroups) {
    const match = group.icons.find(option => option.key === icon)
    if (match) return match.label
  }
  return 'Einkaufskorb'
}

export function searchProductIcons(query: string): ProductIconGroup[] {
  const searchableQuery = searchableText(query)
  if (searchableQuery === '') return productIconGroups
  return productIconGroups
    .map(group => ({
      label: group.label,
      icons: group.icons.filter(icon => [icon.label, ...icon.keywords].some(term => searchableText(term).includes(searchableQuery))),
    }))
    .filter(group => group.icons.length > 0)
}
