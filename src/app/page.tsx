import { Auslosung } from "@/components/auslosung";
import { Playlist } from "@/components/playlist";
import { Card } from "@/components/ui/card";

const termine = [
  ["31.12.2026 – 03.01.2027", "Silvester"],
  ["20.05. – 23.05.2027", "Camping"],
  ["23.09. – 26.09.2027", "Herbst-GT"],
  ["30.12.2027 – 02.01.2028", "Silvester"],
];

export default function Home() {
  return (
    <>
      <Auslosung />
      <div className="mx-auto max-w-3xl">
      <Card id="ueber" title="Über uns"><p>Wir sind ein Verein mit rund 30 Mitgliedern. Dreimal im Jahr kommen wir zu unserem GT zusammen: im Mai zum Camping, im Herbst und an Silvester.</p></Card>
      <Card id="termine" title="Termine"><ul className="space-y-1">{termine.map(([d, n]) => <li key={d}><b>{d}</b> · {n}</li>)}</ul></Card>
      <Card id="galerie" title="Galerie"><p>Fotos folgen.</p></Card>
      <Playlist />
        <Card title="Kontakt">
          <p><a className="text-primary underline" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a></p>
          <p><a className="text-primary underline" href="https://www.instagram.com/exclusivepunkt" target="_blank" rel="noopener noreferrer">Instagram: @exclusivepunkt</a></p>
        </Card>
      </div>
    </>
  );
}
