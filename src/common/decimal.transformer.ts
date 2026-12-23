import { ValueTransformer } from 'typeorm';

// MySQL devuelve las columnas DECIMAL como string: esto las convierte a number.
export const decimal: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value === null || value === undefined ? value : Number(value)),
};

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
