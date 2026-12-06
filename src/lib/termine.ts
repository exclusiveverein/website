const d = (j: number, m: number, t: number) => new Date(j, m - 1, t);

export const ORTE = {
  herbstein: { name: "CVJM-Feriendorf Herbstein", link: "https://www.cvjm-feriendorf.de/" },
  weissensee: { name: "Campingplatz Weißensee", link: "https://campingplatz-weissensee.de/" },
} as const;

export const TERMINE = [
  { name: "Silvester", art: "Silvester", zeitraum: "31.12.2026 – 03.01.2027", start: d(2026, 12, 31), ende: d(2027, 1, 3), gt: "2026-3", ort: ORTE.herbstein },
  { name: "Camping", art: "Mai", zeitraum: "20.05. – 23.05.2027", start: d(2027, 5, 20), ende: d(2027, 5, 23), gt: "2027-1", ort: ORTE.weissensee },
  { name: "Herbst-GT", art: "Herbst", zeitraum: "23.09. – 26.09.2027", start: d(2027, 9, 23), ende: d(2027, 9, 26), gt: "2027-2", ort: ORTE.herbstein },
  { name: "Silvester", art: "Silvester", zeitraum: "30.12.2027 – 02.01.2028", start: d(2027, 12, 30), ende: d(2028, 1, 2), gt: "2027-3", ort: ORTE.herbstein },
];
