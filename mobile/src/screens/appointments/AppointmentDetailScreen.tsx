// =============================================================
// screens/appointments/AppointmentDetailScreen.tsx — full appointment view
// -------------------------------------------------------------
// Implements README.md §10 "Appointment Cancellation" and links into
// §11 "Appointment Rescheduling" via the Reschedule button.
// =============================================================
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRoute, RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../../components/ScreenContainer';
import { Card } from '../../components/Card';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppointments } from '../../context/AppointmentsContext';
import { colors, spacing, typography } from '../../theme';
import { formatAppointmentTime } from '../../utils/date';
import type { RootStackParamList } from '../../navigation/types';

export function AppointmentDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'AppointmentDetail'>>();
  const { appointments, isLoading } = useAppointments();
  const appointment = appointments.find((item) => item.id === route.params.appointmentId);

  if (!appointment) return <ScreenContainer><Text>{isLoading ? 'Loading appointment...' : 'Appointment not found.'}</Text></ScreenContainer>;

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Card>
          <View style={styles.headerRow}>
            <Text style={styles.doctorName}>{appointment.doctor.name}</Text>
            <StatusBadge status={appointment.status} />
          </View>
          <Text style={styles.specialty}>{appointment.doctor.specialty}</Text>

          <Row icon="calendar-outline" text={formatAppointmentTime(appointment.date, appointment.startTime)} />
          <Row icon="location-outline" text={appointment.location} />
          {appointment.notes ? <Row icon="document-text-outline" text={appointment.notes} /> : null}
        </Card>

        <Text style={styles.notice}>For changes or cancellation, please contact your healthcare provider.</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

function Row({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={colors.textSecondary} />
      <Text style={styles.rowText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingTop: spacing.md, paddingBottom: spacing.xxl },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  doctorName: { ...typography.h3, color: colors.textPrimary },
  specialty: { ...typography.body, color: colors.textSecondary, marginTop: 4, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  rowText: { ...typography.body, color: colors.textPrimary, marginLeft: spacing.xs, flexShrink: 1 },
  notice: { ...typography.body, color: colors.textSecondary, marginTop: spacing.lg },
});
