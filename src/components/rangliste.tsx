import type { Zeile } from "@/lib/turnier";

export function Rangliste({ zeilen, weiter = 0 }: { zeilen: Zeile[]; weiter?: number }) {
  if (!zeilen.length) return <p className="text-muted">Noch nichts da.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-right text-[0.9em] tabular-nums">
        <thead><tr>{["#", "Name", "Sp", "S", "N", "±"].map((h) => <th key={h} className={h === "Name" ? "text-left" : "px-1"}>{h}</th>)}</tr></thead>
        <tbody>
          {zeilen.map((z, i) => (
            <tr key={z.key} className={i < weiter ? "border-t border-border bg-primary/10" : "border-t border-border"}>
              <td className="px-1 py-1.5">{i + 1}</td>
              <td className="text-left">{z.name}{z.zusatz && <small className="block text-muted">{z.zusatz}</small>}</td>
              <td className="px-1">{z.sp}</td><td className="px-1">{z.s}</td><td className="px-1">{z.sp - z.s}</td><td className="px-1">{z.d > 0 ? "+" : ""}{z.d}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
