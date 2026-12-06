import { Datenschutz } from "@/components/datenschutz";
import { Card } from "@/components/ui/card";

export default function Impressum() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="breit mb-6 text-4xl">Impressum &amp; Datenschutz</h1>
      <Card title="Impressum">
        <p>Exclusive. e.V. (Sitz: Köln)<br />Sebastianstraße 162<br />50735 Köln</p>
        <p className="mt-3">Vertreten durch den Vorstand: Michi Ries<br />Registergericht: Amtsgericht Köln<br />Registernummer: VR 21418<br />E-Mail: <a className="text-primary underline underline-offset-4" href="mailto:exclusive.verein@gmail.com">exclusive.verein@gmail.com</a></p>
      </Card>
      <Card title="Verbraucherstreitbeilegung">
        <p>Wir sind zur Teilnahme an einem Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle weder bereit noch verpflichtet.</p>
      </Card>
      <Card title="Haftungsausschluss">
        <h3 className="mt-1 font-semibold">Haftung für Inhalte</h3>
        <p className="mt-1">Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 DDG sind wir als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen.</p>
        <p className="mt-2">Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt. Eine diesbezügliche Haftung ist jedoch erst ab dem Zeitpunkt der Kenntnis einer konkreten Rechtsverletzung möglich. Bei Bekanntwerden von entsprechenden Rechtsverletzungen werden wir diese Inhalte umgehend entfernen.</p>
        <h3 className="mt-4 font-semibold">Haftung für Links</h3>
        <p className="mt-1">Unser Angebot enthält Links zu externen Webseiten Dritter, auf deren Inhalte wir keinen Einfluss haben. Deshalb können wir für diese fremden Inhalte auch keine Gewähr übernehmen. Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber der Seiten verantwortlich. Die verlinkten Seiten wurden zum Zeitpunkt der Verlinkung auf mögliche Rechtsverstöße überprüft. Rechtswidrige Inhalte waren zum Zeitpunkt der Verlinkung nicht erkennbar.</p>
        <p className="mt-2">Eine permanente inhaltliche Kontrolle der verlinkten Seiten ist jedoch ohne konkrete Anhaltspunkte einer Rechtsverletzung nicht zumutbar. Bei Bekanntwerden von Rechtsverletzungen werden wir derartige Links umgehend entfernen.</p>
        <h3 className="mt-4 font-semibold">Urheberrecht</h3>
        <p className="mt-1">Die durch die Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen dem deutschen Urheberrecht. Die Vervielfältigung, Bearbeitung, Verbreitung und jede Art der Verwertung außerhalb der Grenzen des Urheberrechtes bedürfen der schriftlichen Zustimmung des jeweiligen Autors bzw. Erstellers. Downloads und Kopien dieser Seite sind nur für den privaten, nicht kommerziellen Gebrauch gestattet.</p>
        <p className="mt-2">Soweit die Inhalte auf dieser Seite nicht vom Betreiber erstellt wurden, werden die Urheberrechte Dritter beachtet. Insbesondere werden Inhalte Dritter als solche gekennzeichnet. Sollten Sie trotzdem auf eine Urheberrechtsverletzung aufmerksam werden, bitten wir um einen entsprechenden Hinweis. Bei Bekanntwerden von Rechtsverletzungen werden wir derartige Inhalte umgehend entfernen.</p>
        <p className="mt-2">Alle auf dieser Webseite wiedergegebenen Marken, Produktnamen und Logos Dritter sind Eigentum ihrer jeweiligen Inhaber.</p>
        <p className="mt-4 text-sm text-muted">Quelle: <a className="underline" href="https://www.e-recht24.de" target="_blank" rel="noopener noreferrer">e-recht24.de</a></p>
      </Card>
      <Datenschutz />
    </div>
  );
}
