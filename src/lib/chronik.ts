// Orte der bisherigen und geplanten Treffen, je Jahr in zeitlicher Reihenfolge.
export const CHRONIK: { jahr: number; orte: string[] }[] = [
  { jahr: 2027, orte: ["Weißensee", "Herbstein", "Herbstein"] },
  { jahr: 2026, orte: ["Dörpen", "Herbstein", "Herbstein"] },
  { jahr: 2025, orte: ["Dörpen", "Affalter", "Herbstein"] },
  { jahr: 2024, orte: ["Festival ohne Bands", "Dörpen", "Herbstein"] },
  { jahr: 2023, orte: ["Festival ohne Bands", "Dörpen", "Herbstein"] },
  { jahr: 2022, orte: ["Kaiserbachtal", "Höxter", "Soltau", "Herbstein"] },
  { jahr: 2021, orte: ["Lindlar", "Pulvermaar", "Soltau", "Herbstein"] },
  { jahr: 2020, orte: ["Lüdenscheid", "Campingplatz Seepark", "Bergwiese Thüringen", "Flugschule Dolmar"] },
  { jahr: 2019, orte: ["Bernsdorf", "Weserschleife", "Sand am Main", "Herbstein"] },
  { jahr: 2018, orte: ["Lüdenscheid", "Pulvermaar", "Soltau", "Hemer"] },
  { jahr: 2017, orte: ["Höxter", "Sand am Main"] },
  { jahr: 2016, orte: ["Edersee"] },
  { jahr: 2015, orte: ["Dutenhofener See"] },
];

// Ungefähre Lage für die Karte. null = Lage noch unklar, erscheint nur in der Liste.
export const LAGE: Record<string, [number, number] | null> = {
  Herbstein: [50.56, 9.35],
  Dörpen: [52.96, 7.33],
  "Festival ohne Bands": [48.12, 9.54], // Dürmentingen
  Affalter: [50.63, 12.73],
  Weißensee: [51.2, 11.07],
  Kaiserbachtal: [49.17, 7.99], // Waldhambach, Pfalz
  Höxter: [51.77, 9.38],
  Soltau: [52.99, 9.84],
  Lindlar: [51.02, 7.38],
  Pulvermaar: [50.13, 6.93],
  Lüdenscheid: [51.22, 7.63],
  "Flugschule Dolmar": [50.62, 10.47],
  "Sand am Main": [49.98, 10.59],
  Hemer: [51.39, 7.77],
  Edersee: [51.18, 9.06],
  "Dutenhofener See": [50.56, 8.6],
  "Campingplatz Seepark": null,
  "Bergwiese Thüringen": null,
  Bernsdorf: null,
  Weserschleife: null,
};

// Zeitpunkt der Treffen je Jahr, in derselben Reihenfolge wie CHRONIK. Nur wo bekannt.
export const ZEITEN: Record<number, string[]> = {
  2027: ["Mai", "Herbst", "Silvester"],
  2026: ["Mai", "Herbst", "Silvester"],
  2025: ["Mai", "Herbst", "Silvester"],
  2024: ["Mai", "Herbst", "Silvester"],
  2023: ["Mai", "Herbst", "Silvester"],
};
