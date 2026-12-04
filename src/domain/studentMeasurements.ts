export const measurementFields = [
  { key: 'weight_kg', label: 'Peso', unit: 'kg' },
  { key: 'height_cm', label: 'Altura', unit: 'cm' },
  { key: 'chest_cm', label: 'Tórax', unit: 'cm' },
  { key: 'waist_cm', label: 'Cintura', unit: 'cm' },
  { key: 'abdomen_cm', label: 'Abdômen', unit: 'cm' },
  { key: 'hips_cm', label: 'Quadril', unit: 'cm' },
  { key: 'right_arm_cm', label: 'Braço direito', unit: 'cm' },
  { key: 'left_arm_cm', label: 'Braço esquerdo', unit: 'cm' },
  { key: 'right_thigh_cm', label: 'Coxa direita', unit: 'cm' },
  { key: 'left_thigh_cm', label: 'Coxa esquerda', unit: 'cm' },
] as const;

export type MeasurementField = (typeof measurementFields)[number]['key'];
export type MeasurementInput = Partial<Record<MeasurementField, number>> & { measured_on: string };
export type StudentMeasurement = MeasurementInput & { id: string };
