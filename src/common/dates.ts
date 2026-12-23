// Fechas "de calendario" (YYYY-MM-DD) en la zona horaria del negocio.
// Las fechas con hora se guardan en UTC; los días (temporadas, "hoy") se calculan en hora local.
export const BUSINESS_TZ = process.env.TIMEZONE ?? 'America/Montevideo';

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Día local (YYYY-MM-DD) de un instante. */
export function localDay(date: Date): string {
  return dayFormatter.format(date);
}

/** Diferencia en minutos entre UTC y la hora local del negocio para ese instante. */
function tzOffsetMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: BUSINESS_TZ,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return (asUtc - date.getTime()) / 60000;
}

/** Instante en que empieza un día local (YYYY-MM-DD 00:00 hora del negocio). */
export function startOfLocalDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d));
  return new Date(guess.getTime() - tzOffsetMinutes(guess) * 60000);
}

/** Suma días a un YYYY-MM-DD. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** Días cobrables: bloques de 24 h desde el retiro, mínimo 1. */
export function rentalDays(startAt: Date, endAt: Date): number {
  const hours = (endAt.getTime() - startAt.getTime()) / 3_600_000;
  return Math.max(1, Math.ceil(hours / 24 - 1e-9));
}
