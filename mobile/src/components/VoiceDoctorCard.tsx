import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../theme';
import type { VoiceDoctorInfo } from '../types';

export function VoiceDoctorCard({ doctor }: { doctor: VoiceDoctorInfo }) {
  const initials = doctor.name
    .replace(/^(Dr\.?|Doctor)\s+/i, '')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View style={styles.card}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.name}>{doctor.name}</Text>
        {doctor.specialty ? <Text style={styles.specialty}>{doctor.specialty}</Text> : null}
        {doctor.details.slice(0, 4).map((detail, index) => (
          <Text key={index} numberOfLines={2} style={styles.detail}>{detail}</Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    shadowColor: '#103459',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primarySurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  avatarText: { ...typography.bodyMedium, color: colors.primary },
  info: { flex: 1 },
  name: { ...typography.bodyMedium, color: colors.textPrimary },
  specialty: { ...typography.body, color: colors.primary, marginTop: 2 },
  detail: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
});
