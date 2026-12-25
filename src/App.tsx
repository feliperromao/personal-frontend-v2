import { lazy, Suspense } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './auth/ProtectedRoute';
import PwaLifecycle from './platform/PwaLifecycle';
import RouteErrorBoundary from './platform/RouteErrorBoundary';

const Login = lazy(() => import('./pages/Login'));
const AccessPassword = lazy(() => import('./pages/AccessPassword'));
const RegisterPersonal = lazy(() => import('./pages/Billing/RegisterPersonal'));
const PersonalBilling = lazy(() => import('./pages/Billing/PersonalBilling'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Students = lazy(() => import('./pages/Students'));
const Finance = lazy(() => import('./pages/Finance'));
const Exercises = lazy(() => import('./pages/Exercises'));
const Trainings = lazy(() => import('./pages/Trainings'));
const StudentWorkouts = lazy(() => import('./pages/StudentWorkouts'));
const StudentAnamnesis = lazy(() => import('./pages/StudentAnamnesis'));
const StudentMeasurements = lazy(() => import('./pages/StudentMeasurements'));
const StudentWorkoutDetails = lazy(() => import('./pages/StudentWorkouts/StudentWorkoutDetails'));
const ActiveExercise = lazy(() => import('./pages/StudentWorkouts/ActiveExercise'));
const Profile = lazy(() => import('./pages/Profile'));
const EvolutionReport = lazy(() => import('./pages/Reports/EvolutionReport'));
const AdminPersonals = lazy(() => import('./pages/Admin/Personals'));
const AdminSubscriptions = lazy(() => import('./pages/Admin/Subscriptions'));
const AdminExercises = lazy(() => import('./pages/Admin/Exercises'));

function RouteLoading() {
  return (
    <Box role="status" aria-label="Carregando página" sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}>
      <CircularProgress size={36} />
    </Box>
  );
}

export default function App() {
  return (
    <>
      <PwaLifecycle />
      <RouteErrorBoundary>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/definir-senha" element={<AccessPassword />} />
            <Route path="/trocar-senha" element={<ProtectedRoute allowedType="ALL" allowPendingPayment allowPendingPassword element={<AccessPassword legacy />} />} />
            <Route path="/cadastro" element={<RegisterPersonal />} />
            <Route path="/assinatura" element={<ProtectedRoute allowedType="PERSONAL" allowPendingPayment element={<PersonalBilling />} />} />
            <Route path="/admin" element={<Navigate to="/admin/personals" replace />} />
            <Route path="/admin/personals" element={<ProtectedRoute allowedType="ADMIN" element={<AdminPersonals />} />} />
            <Route path="/admin/subscriptions" element={<ProtectedRoute allowedType="ADMIN" element={<AdminSubscriptions />} />} />
            <Route path="/admin/exercises" element={<ProtectedRoute allowedType="ADMIN" element={<AdminExercises />} />} />
            <Route path="/" element={<ProtectedRoute allowedType="PERSONAL" element={<Dashboard />} />} />
            <Route path="/students" element={<ProtectedRoute allowedType="PERSONAL" element={<Students />} />} />
            <Route path="/financeiro" element={<ProtectedRoute allowedType="PERSONAL" element={<Finance />} />} />
            <Route path="/exercises" element={<ProtectedRoute allowedType="PERSONAL" element={<Exercises />} />} />
            <Route path="/trainings" element={<ProtectedRoute allowedType="PERSONAL" element={<Trainings />} />} />
            <Route path="/trainings/:trainingId/run" element={<ProtectedRoute allowedType="PERSONAL" element={<StudentWorkoutDetails mode="PERSONAL" />} />} />
            <Route path="/trainings/:trainingId/run/exercises/:exerciseId" element={<ProtectedRoute allowedType="PERSONAL" element={<ActiveExercise mode="PERSONAL" />} />} />
            <Route path="/reports/evolution" element={<ProtectedRoute allowedType="PERSONAL" element={<EvolutionReport mode="PERSONAL" />} />} />
            <Route path="/calendar" element={<Navigate to="/" replace />} />
            <Route path="/my-workouts" element={<ProtectedRoute allowedType="STUDENT" element={<StudentWorkouts />} />} />
            <Route path="/my-workouts/:trainingId" element={<ProtectedRoute allowedType="STUDENT" element={<StudentWorkoutDetails mode="STUDENT" />} />} />
            <Route path="/my-workouts/:trainingId/exercises/:exerciseId" element={<ProtectedRoute allowedType="STUDENT" element={<ActiveExercise mode="STUDENT" />} />} />
            <Route path="/my-evolution" element={<ProtectedRoute allowedType="STUDENT" element={<EvolutionReport mode="STUDENT" />} />} />
            <Route path="/my-anamnesis" element={<ProtectedRoute allowedType="STUDENT" element={<StudentAnamnesis />} />} />
            <Route path="/my-measurements" element={<ProtectedRoute allowedType="STUDENT" element={<StudentMeasurements />} />} />
            <Route path="/profile" element={<ProtectedRoute allowedType="ALL" allowPendingPayment element={<Profile />} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    </>
  );
}
