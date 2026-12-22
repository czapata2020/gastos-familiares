export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
    const { iniciarProgramador } = await import('./lib/notificaciones')
    iniciarProgramador()
    // Cuotas automáticas (hipoteca y otras deudas) desde Mis gastos, cada hora
    const { iniciarSincronizacion } = await import('./lib/cuotasExternas')
    iniciarSincronizacion()
  }
}
