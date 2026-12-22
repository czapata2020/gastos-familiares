export type PersonaId = '1' | '2'
export type Asignacion = PersonaId | 'ambos'
export type TipoConcepto = 'fijo' | 'variable' | 'ocasional'

export type Categoria =
  | 'vivienda' | 'servicios' | 'hogar' | 'alimentos' | 'educacion' | 'salud'
  | 'transporte' | 'seguros' | 'entretenimiento' | 'deudas' | 'otro'

export interface Persona {
  id: PersonaId
  nombre: string
  email: string
  /** WhatsApp con código de país, solo dígitos (ej. 51987654321). */
  telefono: string
  /** ID de WhatsApp de la persona para este negocio (BSUID, ej. "PE.1349…"); Meta lo envía en vez del número a quien usa nombre de usuario. */
  waUserId: string
}

/** Salarios vigentes desde un mes (YYYY-MM). El último periodo con desde <= mes aplica. */
export interface Reparto {
  id: string
  desde: string
  salario1: number
  moneda1: string
  salario2: number
  moneda2: string
  /** 1 unidad de moneda extranjera = tipoCambio unidades de moneda base */
  tipoCambio: number
  /** Si se define, ignora salarios y usa este % para la persona 1 (0-100). */
  porcentajeManual: number | null
  /** Si los salarios son mensuales o anuales. El % no cambia (es una proporción); es para mostrarlos como se cargaron. */
  periodo: 'mensual' | 'anual'
}

export interface Concepto {
  id: string
  nombre: string
  categoria: Categoria
  tipo: TipoConcepto
  montoRef: number | null
  asignadoDefault: Asignacion
  diaVencimiento: number | null
  /** Meses (1-12) en que aplica. Vacío = todos. */
  mesesActivos: number[]
  /** Meses (1-12) en que el monto de referencia se duplica. */
  mesesCuotaDoble: number[]
  nota: string
  activo: boolean
  /** Primer mes (YYYY-MM) en que aplica. null = desde siempre. */
  desde: string | null
  /** Monto automático: de dónde sale (ej. "mis-gastos:hipoteca"). null = el monto se escribe a mano. */
  fuente?: string | null
  /** Solo en memoria: el monto que trajo la fuente para el mes que se está viendo (ya incluye la cuota doble). */
  montoMes?: number | null
  /** Último mes (YYYY-MM), ej. la última cuota. Después deja de aparecer. null = sin fin. */
  hasta: string | null
}

export interface Pago {
  id: string
  conceptoId: string | null
  nombre: string
  categoria: Categoria
  tipo: TipoConcepto
  anio: number
  mes: number
  monto: number
  asignadoA: Asignacion
  pagado: boolean
  fechaPago: string | null
  nota: string
  /** true si alguien eligió a mano a quién se asigna: la asignación automática no lo mueve. */
  asignacionManual: boolean
}

export interface Config {
  monedaBase: string
  /** Reparte los gastos recurrentes completos entre las dos personas según su % de ingreso. */
  asignacionAuto: boolean
}

/** Fila del mes: un pago registrado o un concepto recurrente aún sin registrar. */
export interface FilaMes {
  key: string
  pago: Pago | null
  concepto: Concepto | null
  nombre: string
  categoria: Categoria
  tipo: TipoConcepto
  montoSugerido: number | null
  /** El monto sugerido viene de Mis gastos (fuente de la verdad), no del monto de referencia. */
  montoAutomatico: boolean
  esCuotaDoble: boolean
  diaVencimiento: number | null
  /** Con asignación automática: a quién le toca este recurrente (si no está fijado). */
  asignacionSugerida: PersonaId | null
}

export interface EstadoMes {
  anio: number
  mes: number
  config: Config
  personas: [Persona, Persona]
  porcentaje1: number
  /** Recurrentes de meses anteriores del año: cuánto de más (+) o de menos (−) cargó la persona 1. */
  arrastre1: number
  filas: FilaMes[]
  ocasionales: Concepto[]
  /** Persona que está usando la app (por su correo de acceso); los ocasionales que registre quedan a su nombre. */
  yo?: PersonaId | null
}
