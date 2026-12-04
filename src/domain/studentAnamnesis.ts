export const anamnesisSections = [
  {
    title: 'Treino',
    fields: [
      { name: 'goals', label: 'Objetivos com o treino' },
      { name: 'exercise_history', label: 'Histórico de atividade física' },
      { name: 'availability', label: 'Disponibilidade para treinar', placeholder: 'Dias, horários e duração das sessões' },
    ],
  },
  {
    title: 'Saúde',
    fields: [
      { name: 'health_history', label: 'Condições de saúde e restrições', placeholder: 'Condições relatadas e orientações recebidas' },
      { name: 'pain_and_injuries', label: 'Dores, lesões e cirurgias' },
      { name: 'medications_and_allergies', label: 'Medicamentos e alergias' },
    ],
  },
  {
    title: 'Rotina e observações',
    fields: [
      { name: 'lifestyle', label: 'Hábitos e rotina', placeholder: 'Sono, alimentação, álcool e tabagismo' },
      { name: 'additional_notes', label: 'Observações do personal' },
    ],
  },
] as const satisfies readonly {
  title: string;
  fields: readonly { name: string; label: string; placeholder?: string }[];
}[];

type AnamnesisField = (typeof anamnesisSections)[number]['fields'][number]['name'];

export type AnamnesisAnswers = Partial<Record<AnamnesisField, string>>;
export type StudentAnamnesis = AnamnesisAnswers & { updated_at: string };

export const anamnesisFields = anamnesisSections.flatMap((section) => [...section.fields]);
