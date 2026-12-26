/** Wortlisten für Montagsmaler und Vorschläge für Wer bin ich. Allgemeine Begriffe, keine Namen echter Personen. */
import type { Stufe } from "./spielhalle/typen";

export const MALEN = {
  silvester: { name: "Silvester & Party", woerter: ["Feuerwerk", "Sektglas", "Wunderkerze", "Konfetti", "Luftschlange", "Glücksschwein", "Kleeblatt", "Schornsteinfeger", "Raclette", "Fondue", "Partyhut", "Discokugel", "Countdown", "Rakete", "Böller", "Kater", "Neujahrsvorsatz", "Bleigießen", "Sektkorken", "Mitternacht", "Bierkrug", "Fass", "Zapfhahn", "Trichter", "Kronkorken", "Beerpong", "Flunkyball", "Karaoke", "Tanzfläche", "Polonaise", "Taxi", "Döner", "Pizza", "Katerfrühstück", "Kopfschmerzen", "Schnapsglas", "Cocktail", "Strohhalm", "Eiswürfel", "Hütte", "Kamin", "Schneeballschlacht", "Rodeln", "Glühwein", "Wanderschuh", "Bollerwagen"] },
  allgemein: { name: "Alltag", woerter: ["Regenschirm", "Leuchtturm", "Zahnbürste", "Fahrrad", "Gitarre", "Kaktus", "Ampel", "Burg", "Anker", "Kamera", "Wecker", "Sonnenbrille", "Rucksack", "Brücke", "Vulkan", "Schneemann", "Kühlschrank", "Toaster", "Staubsauger", "Bügeleisen", "Briefkasten", "Gartenzwerg", "Hängematte", "Zelt", "Lagerfeuer", "Leiter", "Schlüssel", "Glühbirne", "Kompass", "Fernbedienung", "Waschmaschine", "Badewanne", "Schaukel", "Rolltreppe", "Aufzug", "Windmühle", "U-Boot", "Hubschrauber", "Traktor", "Kinderwagen", "Einkaufswagen", "Parkuhr", "Mülltonne", "Sanduhr", "Lupe", "Fallschirm"] },
  tiere: { name: "Tiere", woerter: ["Giraffe", "Elefant", "Krake", "Igel", "Pinguin", "Känguru", "Schnecke", "Flamingo", "Hai", "Eule", "Schildkröte", "Krokodil", "Faultier", "Biene", "Qualle", "Fledermaus", "Einhorn", "Dinosaurier", "Seepferdchen", "Papagei", "Kamel", "Nilpferd", "Spinne", "Schmetterling", "Marienkäfer", "Waschbär", "Hummer", "Storch", "Maulwurf", "Zebra", "Wal", "Frosch", "Ziege", "Esel", "Dackel", "Hamster"] },
  essen: { name: "Essen & Trinken", woerter: ["Brezel", "Spaghetti", "Currywurst", "Ananas", "Popcorn", "Sushi", "Wassermelone", "Spiegelei", "Burger", "Zuckerwatte", "Banane", "Brokkoli", "Pommes", "Donut", "Croissant", "Eis am Stiel", "Kaffeemaschine", "Teekanne", "Wurstbrot", "Lebkuchen", "Erdbeere", "Karotte", "Knoblauch", "Hotdog", "Taco", "Pfannkuchen", "Muffin", "Weißwurst", "Gurke", "Zitrone"] },
  schwer: { name: "Abstrakt", woerter: ["Zeitreise", "Heimweh", "Muskelkater", "Stau", "Sonnenfinsternis", "Gänsehaut", "Ohrwurm", "Lampenfieber", "Kopfstand", "Winterschlaf", "Stromausfall", "Weltrekord", "Lottogewinn", "Bauchklatscher", "Schluckauf", "Sternschnuppe", "Echo", "Gewitter", "Regenbogen", "Erdbeben", "Fata Morgana", "Déjà-vu", "Funkloch", "Montagmorgen", "Feierabend", "Sommerzeit", "Fernweh", "Kurzschluss", "Geisterfahrer", "Sackgasse"] },
} as const;
/** „extra“: zusätzliche Liste aus der Datenbank (privat.inhalte → woerter_extra), siehe extra-woerter.ts */
export type MalKategorie = keyof typeof MALEN | "extra";

export const RATEN = {
  figuren: { name: "Figuren aus Film, Serie und Buch", woerter: ["Batman", "Pippi Langstrumpf", "Harry Potter", "Sherlock Holmes", "Shrek", "Homer Simpson", "Pumuckl", "Darth Vader", "Spongebob", "Super Mario", "Elsa", "James Bond", "Biene Maja", "Gandalf", "Pikachu", "Asterix", "Obelix", "Jack Sparrow", "Rotkäppchen", "Der Grinch", "Lara Croft", "Bob der Baumeister", "Kermit", "Sandmännchen", "Benjamin Blümchen", "Garfield", "Dracula", "Rapunzel", "Peter Pan", "Yoda", "Spider-Man", "Hulk", "Micky Maus", "Donald Duck", "Dagobert Duck", "Bart Simpson", "Barbie", "Tarzan", "Robin Hood", "Zorro", "Heidi", "Winnie Puuh", "Nemo", "Simba", "Aladdin", "Captain Hook", "Gollum", "Hermine Granger", "Frankensteins Monster", "Der kleine Prinz"] },
  tiere: { name: "Tiere", woerter: [...MALEN.tiere.woerter] },
  berufe: { name: "Berufe", woerter: ["Pilotin", "Zahnarzt", "Bäcker", "Schornsteinfeger", "Hebamme", "Astronautin", "DJ", "Barkeeper", "Försterin", "Tätowierer", "Bestatter", "Lehrerin", "Polizist", "Schiedsrichter", "Busfahrer", "Imker", "Steuerberaterin", "Clown", "Koch", "Gärtnerin", "Dachdecker", "Tierärztin", "Postbote", "Rettungsschwimmer", "Zauberer", "Kapitänin", "Friseur", "Metzger", "Bademeister", "Türsteher"] },
  dinge: { name: "Gegenstände", woerter: ["Kühlschrank", "Toaster", "Klobürste", "Fernbedienung", "Regenschirm", "Zahnbürste", "Bierdeckel", "Kronkorken", "Socke", "Gartenzwerg", "Feuerlöscher", "Luftmatratze", "Taschenlampe", "Bierkasten", "Grill", "Kaffeetasse", "Wäscheklammer", "Duschvorhang", "Handy", "Fahrradschloss", "Rasenmäher", "Kuscheltier", "Hängematte", "Thermoskanne", "Schlitten"] },
  silvester: { name: "Silvester & Party", woerter: ["Sektkorken", "Wunderkerze", "Glücksschwein", "Bleifigur", "Böller", "Raclette-Pfännchen", "Luftschlange", "Konfetti", "Neujahrsvorsatz", "Kater", "Discokugel", "Beerpong-Becher", "Trichter", "Partyhut", "Mitternachtskuss", "Schnapsglas", "Rakete", "Countdown", "Glühwein", "Katerfrühstück"] },
} as const;
export type RatKategorie = keyof typeof RATEN | "extra";

/** Stufen für Wer bin ich: leicht = kennt jeder, mittel = die ganze Liste oben, schwer = eigene, kniffligere Begriffe. */
const RATEN_STUFE: Record<keyof typeof RATEN, { leicht: readonly string[]; schwer: readonly string[] }> = {
  figuren: {
    leicht: ["Batman", "Harry Potter", "Shrek", "Homer Simpson", "Spongebob", "Super Mario", "Elsa", "James Bond", "Biene Maja", "Pikachu", "Asterix", "Rotkäppchen", "Micky Maus", "Donald Duck", "Spider-Man", "Barbie", "Heidi", "Nemo", "Simba", "Pumuckl", "Darth Vader", "Pippi Langstrumpf", "Benjamin Blümchen", "Sandmännchen"],
    schwer: ["Momo", "Jim Knopf", "Räuber Hotzenplotz", "Das Sams", "Rumpelstilzchen", "Frau Holle", "Struwwelpeter", "Pinocchio", "Moby Dick", "Dr. Jekyll", "Odysseus", "Medusa", "Robinson Crusoe", "Huckleberry Finn", "Gulliver", "Der gestiefelte Kater", "Rübezahl", "Lucky Luke", "Krümelmonster", "Wickie", "Alf", "Hui Buh", "Mephisto", "Kapitän Blaubär", "Mary Poppins", "Graf Zahl"],
  },
  tiere: {
    leicht: ["Giraffe", "Elefant", "Igel", "Pinguin", "Känguru", "Schnecke", "Hai", "Eule", "Schildkröte", "Krokodil", "Biene", "Papagei", "Kamel", "Spinne", "Schmetterling", "Zebra", "Frosch", "Esel", "Hamster", "Storch", "Wal"],
    schwer: ["Axolotl", "Schnabeltier", "Gürteltier", "Ameisenbär", "Okapi", "Narwal", "Tapir", "Gnu", "Lemur", "Chamäleon", "Wombat", "Pfau", "Leguan", "Kolibri", "Tukan", "Murmeltier", "Siebenschläfer", "Stachelrochen", "Gecko", "Dachs", "Luchs", "Steinbock", "Gämse", "Seeigel", "Faultier"],
  },
  berufe: {
    leicht: ["Bäcker", "Polizist", "Koch", "Lehrerin", "Zahnarzt", "Busfahrer", "Friseur", "Clown", "Pilotin", "Feuerwehrfrau", "Ärztin", "Postbote", "Gärtnerin", "Metzger", "Astronautin", "Zauberer", "DJ", "Barkeeper"],
    schwer: ["Notarin", "Hufschmied", "Orgelbauer", "Sommelier", "Kammerjäger", "Archäologin", "Glaser", "Souffleuse", "Fluglotse", "Hörakustikerin", "Bestatter", "Steuerberaterin", "Imker", "Schornsteinfeger", "Hebamme", "Stuntfrau", "Puppenspieler", "Bergführerin", "Uhrmacher", "Lokführerin"],
  },
  dinge: {
    leicht: ["Kühlschrank", "Toaster", "Regenschirm", "Zahnbürste", "Socke", "Handy", "Grill", "Kaffeetasse", "Taschenlampe", "Fernbedienung", "Kuscheltier", "Bierkasten", "Schlitten", "Luftmatratze", "Rasenmäher"],
    schwer: ["Eierschneider", "Schuhlöffel", "Knoblauchpresse", "Nudelholz", "Brieföffner", "Lockenwickler", "Sanduhr", "Kompass", "Stimmgabel", "Zollstock", "Wasserwaage", "Pfeffermühle", "Fliegenklatsche", "Schneekugel", "Metronom", "Lupe", "Teesieb", "Korkenzieher", "Wäscheklammer", "Thermoskanne"],
  },
  silvester: {
    leicht: ["Wunderkerze", "Konfetti", "Rakete", "Böller", "Partyhut", "Countdown", "Glühwein", "Schnapsglas", "Luftschlange", "Glücksschwein", "Discokugel", "Kater", "Sektkorken"],
    schwer: ["Feuerzangenbowle", "Wachsgießen", "Glückskeks", "Marzipanschwein", "Tischfeuerwerk", "Knallbonbon", "Sektkühler", "Neujahrsbrezel", "Pfannkuchen", "Hufeisen", "Fliegenpilz", "Vorsatzliste", "Raclette-Pfännchen", "Neujahrsvorsatz", "Katerfrühstück", "Bleifigur"],
  },
};
export const ratWoerter = (k: keyof typeof RATEN, stufe: Stufe = "mittel"): readonly string[] =>
  stufe === "mittel" ? RATEN[k].woerter : RATEN_STUFE[k][stufe];

export const zufall = <T,>(liste: readonly T[]) => liste[Math.floor(Math.random() * liste.length)];
export function mischen<T>(liste: readonly T[]) {
  const a = [...liste];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
