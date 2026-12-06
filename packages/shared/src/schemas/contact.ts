import { z } from "zod";

export const ContactTopicSchema = z.enum(["GENERAL", "DIETITIAN_APPLICATION", "TECHNICAL", "PRIVACY", "OTHER"]);
export type ContactTopic = z.infer<typeof ContactTopicSchema>;

export const CONTACT_TOPIC_LABELS: Record<ContactTopic, string> = {
  GENERAL: "Genel soru",
  DIETITIAN_APPLICATION: "Diyetisyen başvurusu / iş birliği",
  TECHNICAL: "Teknik sorun",
  PRIVACY: "Kişisel veri (KVKK) talebi",
  OTHER: "Diğer",
};

// Herkese açık iletişim formu. `website` bir bal küpü (honeypot) alanıdır: insanlar görmez, botlar doldurur;
// dolu gelirse mesaj sessizce yok sayılır.
export const SendContactMessageInputSchema = z.object({
  name: z.string().trim().min(2, "Adınızı girin").max(100),
  email: z.string().trim().email("Geçerli bir e-posta girin").max(200),
  topic: ContactTopicSchema,
  message: z.string().trim().min(10, "Mesajınız en az 10 karakter olmalı").max(2000, "Mesajınız en fazla 2000 karakter olabilir"),
  consent: z.literal(true, { errorMap: () => ({ message: "Aydınlatma metnini okuduğunuzu onaylamalısınız" }) }),
  website: z.string().max(200).optional(),
});
export type SendContactMessageInput = z.infer<typeof SendContactMessageInputSchema>;

export const ContactMessageSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string(),
  topic: ContactTopicSchema,
  message: z.string(),
  handledAt: z.string().nullable(),
  createdAt: z.string(),
});
export type ContactMessage = z.infer<typeof ContactMessageSchema>;

export const ListContactMessagesInputSchema = z.object({
  onlyOpen: z.boolean().default(false),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export type ListContactMessagesInput = z.infer<typeof ListContactMessagesInputSchema>;

export const SetContactHandledInputSchema = z.object({ id: z.string().uuid(), handled: z.boolean() });
export type SetContactHandledInput = z.infer<typeof SetContactHandledInputSchema>;

// Çözümlenmiş mesajların saklanma süresi (gün); süre dolunca kişisel veri silinir.
export const CONTACT_MESSAGE_RETENTION_DAYS = 365;
