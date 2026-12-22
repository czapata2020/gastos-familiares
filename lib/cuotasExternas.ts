// Cuotas automáticas desde Mis gastos (la fuente de la verdad de las deudas: cronograma real del banco).
// Cada hora se traen las cuotas por mes (GET {MIS_GASTOS_API_URL}/api/cuotas con Bearer MIS_GASTOS_API_SECRET)
// y se guardan en cuotas_externas. Un gasto con "monto automático" usa ese monto en cada mes, y los pagos
// de ese gasto que aún NO están pagados se actualizan solos si la cuota cambió (por ejemplo tras un abono).
// Lo ya pagado nunca se toca.
import 'server-only'
import { getDb } from './db'

export type CuotaExterna = { fuente: string; nombre: string; anio: number; mes: number; monto: number; vence: string | null; estado: 'pagada' | 'proyectada' }

/** Valida la respuesta de Mis gastos. Lo que no cuadra se descarta (mejor sin dato que con un monto raro). */
export function leerRespuesta(json: unknown): CuotaExterna[] {
  const deudas = (json as { deudas?: unknown })?.deudas
  if (!Array.isArray(deudas)) throw new Error('respuesta sin "deudas"')
  const out: CuotaExterna[] = []
  for (const d of deudas as Record<string, unknown>[]) {
    if (typeof d?.clave !== 'string' || !/^[a-z0-9-]{1,40}$/.test(d.clave)) continue
    const nombre = typeof d.nombre === 'string' ? d.nombre.slice(0, 80) : d.clave
    for (const m of Array.isArray(d.meses) ? (d.meses as Record<string, unknown>[]) : []) {
      const mes = typeof m?.mes === 'string' ? /^(\d{4})-(0[1-9]|1[0-2])$/.exec(m.mes) : null
      const monto = Number(m?.monto)
      if (!mes || !Number.isFinite(monto) || monto <= 0 || monto > 1_000_000) continue
      out.push({
        fuente: `mis-gastos:${d.clave}`, nombre, anio: Number(mes[1]), mes: Number(mes[2]),
        monto: Math.round(monto * 100) / 100,
        vence: typeof m.vence === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(m.vence) ? m.vence : null,
        estado: m.estado === 'pagada' ? 'pagada' : 'proyectada',
      })
    }
  }
  return out
}

/** Guarda las cuotas y pone el monto nuevo en los pagos NO pagados de los gastos automáticos. */
export function aplicarCuotas(cuotas: CuotaExterna[]): { guardadas: number; pagosActualizados: number } {
  const db = getDb()
  const guardar = db.prepare(`INSERT INTO cuotas_externas (fuente, nombre, anio, mes, monto, vence, estado, actualizado)
    VALUES (@fuente, @nombre, @anio, @mes, @monto, @vence, @estado, datetime('now'))
    ON CONFLICT(fuente, anio, mes) DO UPDATE SET nombre=@nombre, monto=@monto, vence=@vence, estado=@estado, actualizado=datetime('now')`)
  const actualizar = db.prepare(`UPDATE pagos SET monto = @monto, actualizado_en = datetime('now')
    WHERE pagado = 0 AND anio = @anio AND mes = @mes AND ABS(monto - @monto) >= 0.005
      AND concepto_id IN (SELECT id FROM conceptos WHERE fuente = @fuente)`)
  let pagosActualizados = 0
  db.transaction(() => {
    for (const c of cuotas) {
      guardar.run(c)
      pagosActualizados += actualizar.run(c).changes
    }
  })()
  return { guardadas: cuotas.length, pagosActualizados }
}

/** Al marcar un gasto como automático: aplica ya las cuotas guardadas a sus pagos sin pagar (sin esperar la hora). */
export function reaplicarFuente(fuente: string) {
  const filas = getDb().prepare('SELECT * FROM cuotas_externas WHERE fuente = ?').all(fuente) as CuotaExterna[]
  return filas.length ? aplicarCuotas(filas) : { guardadas: 0, pagosActualizados: 0 }
}

/** Fuentes disponibles para elegir en Ajustes (con la cuota del mes actual, si la hay). */
export function listarFuentes(anio: number, mes: number): { fuente: string; nombre: string; montoMes: number | null; actualizado: string }[] {
  return (getDb().prepare(`SELECT fuente, MAX(nombre) AS nombre, MAX(actualizado) AS actualizado,
      MAX(CASE WHEN anio = ? AND mes = ? THEN monto END) AS montoMes
    FROM cuotas_externas GROUP BY fuente ORDER BY fuente`).all(anio, mes) as { fuente: string; nombre: string; montoMes: number | null; actualizado: string }[])
}

export async function sincronizarCuotas(): Promise<{ guardadas: number; pagosActualizados: number } | null> {
  const url = (process.env.MIS_GASTOS_API_URL ?? '').replace(/\/+$/, '')
  const secreto = process.env.MIS_GASTOS_API_SECRET ?? ''
  if (!url || !secreto) return null                       // sin configurar: los montos siguen siendo a mano
  const r = await fetch(`${url}/api/cuotas`, { headers: { authorization: `Bearer ${secreto}` }, cache: 'no-store', signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error(`Mis gastos respondió HTTP ${r.status}`)
  return aplicarCuotas(leerRespuesta(await r.json()))
}

/** Al arrancar y luego cada hora. Si falla, se queda con lo último que trajo (y el monto de referencia de respaldo). */
export function iniciarSincronizacion() {
  if (!process.env.MIS_GASTOS_API_URL || !process.env.MIS_GASTOS_API_SECRET) {
    console.log('[cuotas] sin MIS_GASTOS_API_URL / MIS_GASTOS_API_SECRET: montos automáticos apagados')
    return
  }
  const correr = () => sincronizarCuotas()
    .then(r => r && console.log(`[cuotas] ${r.guardadas} cuotas de Mis gastos · ${r.pagosActualizados} pagos sin pagar actualizados`))
    .catch(err => console.error('[cuotas] no se pudo traer de Mis gastos:', (err as Error).message))
  setInterval(correr, 60 * 60 * 1000).unref()
  correr()
}
