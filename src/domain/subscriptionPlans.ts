export const subscriptionResources = [
  { usage: 'students', limit: 'max_students', unlimited: 'unlimited_students', label: 'Alunos', singular: 'aluno' },
  { usage: 'exercises', limit: 'max_exercises', unlimited: 'unlimited_exercises', label: 'Exercícios', singular: 'exercício' },
  { usage: 'trainings', limit: 'max_training', unlimited: 'unlimited_training', label: 'Treinos', singular: 'treino' },
] as const;
