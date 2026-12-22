import { handler, leerConcepto } from '@/lib/api'
import { borrarConcepto, guardarConcepto } from '@/lib/repo'
import { reaplicarFuente } from '@/lib/cuotasExternas'

type Ctx = { params: Promise<{ id: string }> }

export const PUT = handler(async (req: Request, { params }: Ctx) => {
  const { id } = await params
  const c = leerConcepto(await req.json())
  guardarConcepto({ ...c, id })
  if (c.fuente) reaplicarFuente(c.fuente)   // monto automático: los meses sin pagar toman ya la cuota de Mis gastos
})

export const DELETE = handler(async (_req: Request, { params }: Ctx) => {
  borrarConcepto((await params).id)
})
