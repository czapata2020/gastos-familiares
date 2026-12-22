// Barra de la plataforma: la misma en el portafolio y en Cuentas claras (copia en investment-portafolio/components/MenuPlataforma.tsx).
// Si cambias una, cambia la otra. Enlaces normales: cada sección es otra app, con su propio login de Cloudflare
// (mismo equipo, así que al saltar de una a otra no pide otro código).

import type { CSSProperties } from "react";

export type Seccion = "compartidas" | "inversiones" | "mis-gastos";

const SECCIONES: { id: Seccion; larga: string; corta: string; url: string | null; color: string }[] = [
  { id: "compartidas", larga: "Cuentas compartidas", corta: "Compartidas", url: "https://app.cuentasclaras.stream", color: "#4cc3a8" },
  { id: "inversiones", larga: "Inversiones", corta: "Inversiones", url: "https://portafolio-inversiones.cuentasclaras.stream", color: "#4a90c0" },
  { id: "mis-gastos", larga: "Mis gastos", corta: "Mis gastos", url: "https://mis-gastos.cuentasclaras.stream", color: "#ed7d40" },
];

export function MenuPlataforma({ actual }: { actual: Seccion }) {
  return (
    <nav className="plataforma" aria-label="Secciones">
      <div className="plataforma-in">
        {SECCIONES.map((s) => {
          const texto = <><span className="plataforma-larga">{s.larga}</span><span className="plataforma-corta">{s.corta}</span></>;
          const estilo = { "--p-c": s.color } as CSSProperties;
          if (s.id === actual) return <span key={s.id} className="plataforma-item activo" aria-current="page" style={estilo}>{texto}</span>;
          if (!s.url) return <span key={s.id} className="plataforma-item pronto" aria-disabled="true" style={estilo}>{texto}<small>pronto</small></span>;
          return <a key={s.id} className="plataforma-item" href={s.url} style={estilo}>{texto}</a>;
        })}
      </div>
    </nav>
  );
}
