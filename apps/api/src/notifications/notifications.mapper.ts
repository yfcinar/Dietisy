import type { Notification as NotificationRow } from "@dietisy/db";
import type { Notification } from "@dietisy/shared";

export function toNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    type: row.type,
    payload: (row.payload as Record<string, unknown>) ?? {},
    isRead: row.isRead,
    createdAt: row.createdAt.toISOString(),
  };
}
