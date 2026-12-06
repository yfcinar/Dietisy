import type { Appointment as AppointmentRow, ClientProfile, DietitianProfile, User } from "@dietisy/db";
import type { Appointment, Role } from "@dietisy/shared";

type AppointmentWithParties = AppointmentRow & {
  client: ClientProfile & { user: User };
  dietitian: DietitianProfile & { user: User };
  order?: { package: { title: string } } | null;
};

export function toAppointment(row: AppointmentWithParties, viewerRole: Role): Appointment {
  const counterpartUser = viewerRole === "CLIENT" ? row.dietitian.user : row.client.user;
  return {
    id: row.id,
    clientId: row.clientId,
    dietitianId: row.dietitianId,
    scheduledAt: row.scheduledAt.toISOString(),
    durationMinutes: row.durationMinutes,
    status: row.status,
    type: row.type,
    meetingLink: row.meetingLink,
    packageTitle: row.order?.package.title ?? null,
    counterpartFirstName: counterpartUser.firstName,
    counterpartLastName: counterpartUser.lastName,
  };
}
