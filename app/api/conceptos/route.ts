import { handler, leerConcepto } from '@/lib/api'
import { guardarConcepto, listConceptos } from '@/lib/repo'
import { reaplicarFuente } from '@/lib/cuotasExternas'

export const dynamic = 'force-dynamic'

export const GET = handler(() => listConceptos(true))

export const POST = handler(async (req: Request) => {
  const c = leerConcepto(await req.json())
  const id = guardarConcepto(c)
  if (c.fuente) reaplicarFuente(c.fuente)
  return { ok: true, id }
})
