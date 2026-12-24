
export interface User {
  id?: string;
  type?: UserRole;
  name: string;
  email: string;
  password: string;
  password_change_pending?: boolean;
  confirm_password: string;
  phone: string;
  birthdate: string;
  weight: number;
  height: number;
  monthly_value_brl: number;
  blocked: boolean;
  show_workout_timer?: boolean;
  show_anamnesis?: boolean;
  show_measurements?: boolean;
  subscription_id?: string | null;
  pending_subscription_id?: string | null;
  subscription_trial?: PlanTrial | null;
}

export type UserRole = 'ADMIN' | 'PERSONAL' | 'STUDENT';

export interface PlanTrial {
  subscription_id: string;
  expires_at: string;
}

export interface PersonalAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  blocked: boolean;
  type: 'PERSONAL';
  subscription_id: string | null;
  pending_subscription_id?: string | null;
  subscription_trial?: PlanTrial | null;
}

export interface PersonalAccountInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirm_password: string;
  blocked: boolean;
  subscription_id: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  max_students: number;
  max_exercises: number;
  max_training: number;
  unlimited_students: boolean;
  unlimited_exercises: boolean;
  unlimited_training: boolean;
  price_brl: number;
}

type PlanLimit = 'max_students' | 'max_exercises' | 'max_training';

export type SubscriptionPlanInput = Omit<SubscriptionPlan, 'id' | PlanLimit> & Partial<Pick<SubscriptionPlan, PlanLimit>>;

export interface Exercise {
  id: string;
  name: string;
  type: string;
  personal_id?: string;
  instructions?: string;
  load_progression?: boolean;
  video?: string;
  rest: number;
  series: number;
  repetitions?: number;
}

export interface ExerciseInput {
  name: string;
  type: string;
  instructions: string;
  rest: number;
  series: number;
}

export interface ExerciseVideoInput {
  videoFile?: File;
  removeVideo?: boolean;
}

export type DefaultExercise = Pick<Exercise, 'id' | 'name' | 'type' | 'video'>;
export type AdminDefaultExercise = DefaultExercise & { active: boolean };
export type DefaultExerciseInput = Pick<ExerciseInput, 'name' | 'type'> & ExerciseVideoInput & { active: boolean };

export interface ExerciseGroup {
  id: string;
  exercise_ids: string[];
  series: number;
  rest: number;
}

export interface TrainingInput {
  name: string,
  description?: string,
  show_to_student: boolean,
  student_id?: string,
  exercises: Exercise[],
  exercise_groups?: ExerciseGroup[]
}

export interface Training extends TrainingInput {
  id?: string,
  personal_id?: string,
}

export type FinishStatus = 'LEVE' | 'MODERADA' | 'INTENSA' | 'MUITO_INTENSA';

export interface CompletedSeries {
  exercise_id: string;
  series: number;
  load: number;
  completed_at: string;
}

export interface TrainingProgress {
  id: string;
  training_id: string;
  name?: string;
  description?: string;
  student_id?: string;
  personal_id?: string;
  executor_id?: string;
  executor_type?: UserRole;
  training?: Training;
  exercises?: Exercise[];
  exercise_groups?: ExerciseGroup[];
  status?: string;
  started_at?: string;
  finished_at?: string;
  current_exercise_id?: string;
  completed_exercises?: string[];
  completed_series?: CompletedSeries[];
  last_loads?: Record<string, number>;
  finish_feedback?: string;
  finish_status?: FinishStatus;
}

export interface EvolutionExercise {
  id: string;
  name: string;
  executions: number;
  personal_best: number;
}

export interface EvolutionPoint {
  progress_id: string;
  training_id: string;
  training_name: string;
  executed_at: string;
  max_load: number;
  average_load: number;
  completed_series: number;
  planned_series: number;
  loads: number[];
}

export interface WorkoutExecution {
  progress_id: string;
  training_id: string;
  training_name: string;
  started_at: string | null;
  executed_at: string;
  finish_status: FinishStatus | null;
  finish_feedback: string | null;
  completed_series: number;
  exercises: { id: string; name: string; planned_series: number; loads: number[] }[];
}

export interface EvolutionReport {
  subject: { id: string; name: string; type: UserRole };
  trainings: { id: string; name: string }[];
  exercises: EvolutionExercise[];
  history: WorkoutExecution[];
  selected_exercise_id: string | null;
  summary: {
    initial_load: number | null;
    current_load: number | null;
    absolute_change: number | null;
    percentage_change: number | null;
    personal_best: number | null;
    total_executions: number;
    total_series: number;
  };
  points: EvolutionPoint[];
}

export interface RouteMetadata {
  path: string;
  label: string;
  roles: UserRole[];
}

export interface NavigationItem extends RouteMetadata {
  icon: string;
}

export type ExerciseCategory = {
  name: string;
  type: string;
};

export const exerciseCategories: ExerciseCategory[] = [
  { name: "CHEST", type: "Peito" },
  { name: "BACK", type: "Costas" },
  { name: "LEGS", type: "Pernas" },
  { name: "SHOULDERS", type: "Ombros" },
  { name: "BICEPS", type: "Biceps" },
  { name: "TRICEPS", type: "Triceps" },
  { name: "FOREARMS", type: "Antebraços" },
  { name: "ABS", type: "Abdomem" },
  { name: "GLUTES", type: "Gluteos" },
  { name: "CALVES", type: "Panturrilhas" },
  { name: "CARDIO", type: "Cardio" },
  { name: "MOBILITY", type: "Mobilidade" }
];
