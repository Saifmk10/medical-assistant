// =============================================================
// context/AppointmentsContext.tsx — shared appointment state
// -------------------------------------------------------------
// Shares appointment state and reports service errors to screens.
// =============================================================
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  bookAppointment as bookAppointmentApi,
  cancelAppointment as cancelAppointmentApi,
  getUpcomingAppointments,
  rescheduleAppointment as rescheduleAppointmentApi,
} from '../services/appointmentService';
import type { Appointment, AppointmentSlot } from '../types';

interface AppointmentsContextValue {
  appointments: Appointment[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  bookAppointment: (appointment: Appointment) => Promise<void>;
  cancelAppointment: (id: string) => Promise<void>;
  rescheduleAppointment: (id: string, slot: AppointmentSlot) => Promise<void>;
}

const AppointmentsContext = createContext<AppointmentsContextValue | undefined>(undefined);

export function AppointmentsProvider({ children }: { children: React.ReactNode }) {
  const { patient } = useAuth();
  const userId = patient?.id ?? null;
  const requestId = useRef(0);
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const request = ++requestId.current;
    setOwnerId(userId);
    setAppointments([]);
    setError(null);
    if (!userId) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await getUpcomingAppointments(userId);
      if (request === requestId.current) setAppointments(data);
    } catch (cause: unknown) {
      if (request === requestId.current) {
        setError(cause instanceof Error ? cause.message : 'Could not load appointments.');
      }
    } finally {
      if (request === requestId.current) setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    // Reset the visible patient data immediately when the session changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    return () => { requestId.current += 1; };
  }, [refresh]);

  const bookAppointment = useCallback(
    async (appointment: Appointment) => {
      await bookAppointmentApi(appointment);
      await refresh();
    },
    [refresh]
  );

  const cancelAppointment = useCallback(
    async (id: string) => {
      await cancelAppointmentApi(id);
      await refresh();
    },
    [refresh]
  );

  const rescheduleAppointment = useCallback(
    async (id: string, slot: AppointmentSlot) => {
      await rescheduleAppointmentApi(id, slot);
      await refresh();
    },
    [refresh]
  );

  return (
    <AppointmentsContext.Provider
      value={{
        appointments: ownerId === userId ? appointments : [],
        isLoading: ownerId === userId ? isLoading : Boolean(userId),
        error: ownerId === userId ? error : null,
        refresh, bookAppointment, cancelAppointment, rescheduleAppointment,
      }}
    >
      {children}
    </AppointmentsContext.Provider>
  );
}

export function useAppointments() {
  const ctx = useContext(AppointmentsContext);
  if (!ctx) throw new Error('useAppointments must be used within an AppointmentsProvider');
  return ctx;
}
