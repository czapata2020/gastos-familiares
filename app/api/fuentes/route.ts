import { handler } from '@/lib/api'
import { listarFuentes } from '@/lib/cuotasExternas'

export const dynamic = 'force-dynamic'

// Montos automáticos que se pueden elegir para un gasto (vienen de Mis gastos).
export const GET = handler(() => {
  const hoy = new Date()
  return listarFuentes(hoy.getFullYear(), hoy.getMonth() + 1)
})
