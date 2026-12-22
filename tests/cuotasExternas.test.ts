import { describe, expect, it, beforeAll } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// Base temporal: nada de datos reales.
beforeAll(() => { process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cuotas-')), 'gastos.db') })

const respuesta = {
  deudas: [{ clave: 'hipoteca', nombre: 'Hipoteca Banco', meses: [
    { mes: '2027-01', monto: 2000.004, vence: '2027-01-04', estado: 'pagada', doble: true },
    { mes: '2027-02', monto: 1000, vence: '2027-02-03', estado: 'proyectada', doble: false },
    { mes: '2027-13', monto: 1000 },                    // mes inválido
    { mes: '2027-03', monto: -5 },                      // monto inválido
  ] }, { clave: 'NO VALIDA', meses: [{ mes: '2027-01', monto: 1 }] }],
}

describe('cuotas automáticas desde Mis gastos', () => {
  it('valida la respuesta: descarta meses, montos y claves raras, y redondea al céntimo', async () => {
    const { leerRespuesta } = await import('@/lib/cuotasExternas')
    const r = leerRespuesta(respuesta)
    expect(r.map(c => [c.fuente, c.anio, c.mes, c.monto, c.estado])).toEqual([
      ['mis-gastos:hipoteca', 2027, 1, 2000, 'pagada'], ['mis-gastos:hipoteca', 2027, 2, 1000, 'proyectada'],
    ])
    expect(() => leerRespuesta({})).toThrow()
  })

  it('el gasto automático usa la cuota del mes; los pagos sin pagar se actualizan y lo pagado no se toca', async () => {
    const { leerRespuesta, aplicarCuotas } = await import('@/lib/cuotasExternas')
    const { guardarConcepto, crearPago, getEstadoMes, listPagos } = await import('@/lib/repo')
    const base = { categoria: 'vivienda' as const, tipo: 'fijo' as const, asignadoDefault: 'ambos' as const, diaVencimiento: 3,
      mesesActivos: [], mesesCuotaDoble: [1, 8], nota: '', activo: true, desde: null, hasta: null }
    const auto = guardarConcepto({ ...base, nombre: 'Hipoteca', montoRef: 999, fuente: 'mis-gastos:hipoteca' })
    const manual = guardarConcepto({ ...base, nombre: 'Otro', montoRef: 100, mesesCuotaDoble: [] })
    crearPago({ conceptoId: auto, nombre: 'Hipoteca', categoria: 'vivienda', tipo: 'fijo', anio: 2027, mes: 2, monto: 999, asignadoA: '1', pagado: false })
    crearPago({ conceptoId: auto, nombre: 'Hipoteca', categoria: 'vivienda', tipo: 'fijo', anio: 2027, mes: 1, monto: 1998, asignadoA: '1', pagado: true })

    const r = aplicarCuotas(leerRespuesta(respuesta))
    expect(r).toEqual({ guardadas: 2, pagosActualizados: 1 })
    expect(listPagos(2027, 2).find(p => p.conceptoId === auto)?.monto).toBe(1000)   // sin pagar: actualizado
    expect(listPagos(2027, 1).find(p => p.conceptoId === auto)?.monto).toBe(1998)   // pagado: intacto

    const marzo = getEstadoMes(2027, 3).filas            // sin cuota traída: queda el monto de referencia
    expect(marzo.find(f => f.concepto?.id === auto)?.montoSugerido).toBe(999)
    expect(marzo.find(f => f.concepto?.id === auto)?.montoAutomatico).toBe(false)
    const febrero = getEstadoMes(2027, 2).filas
    expect(febrero.find(f => f.concepto?.id === auto)?.montoAutomatico).toBe(true)
    expect(getEstadoMes(2027, 1).filas.find(f => f.concepto?.id === manual)?.montoSugerido).toBe(100)
  })
})
