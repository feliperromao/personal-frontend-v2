import { DefaultExercise, exerciseCategories } from './types';

export function getExerciseCategory(value: string) {
  return exerciseCategories.find((category) => category.name === value || category.type === value);
}

function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
}

export function filterExercises<T extends DefaultExercise>(exercises: T[], search: string, group: string) {
  const term = normalizeSearch(search.trim());
  return exercises.filter((exercise) => (
    normalizeSearch(exercise.name).includes(term) && (!group || getExerciseCategory(exercise.type)?.name === group)
  ));
}
