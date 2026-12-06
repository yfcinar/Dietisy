import type { PrismaService } from "../prisma/prisma.service";
import { SendContactMessageInputSchema } from "@fit-sihirbaz/shared";
import { ContactService } from "./contact.service";
import { ContactMessageNotFoundError } from "./contact.errors";

const valid = {
  name: "Ayşe Demir",
  email: "Ayse@Example.com",
  topic: "GENERAL" as const,
  message: "Merhaba, platformla ilgili bir sorum var.",
  consent: true as const,
};

describe("ContactService", () => {
  let prisma: any;
  let service: ContactService;

  beforeEach(() => {
    prisma = {
      contactMessage: {
        create: jest.fn().mockResolvedValue({}),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      },
    };
    service = new ContactService(prisma as PrismaService);
  });

  describe("send", () => {
    it("mesajı kaydeder; e-postayı küçük harfe çevirir ve onay alanını saklamaz", async () => {
      await expect(service.send(valid)).resolves.toEqual({ success: true });
      expect(prisma.contactMessage.create).toHaveBeenCalledWith({
        data: { name: "Ayşe Demir", email: "ayse@example.com", topic: "GENERAL", message: valid.message },
      });
    });

    it("bal küpü alanı doluysa (bot) kaydetmez ama başarı döner", async () => {
      await expect(service.send({ ...valid, website: "http://spam.example" })).resolves.toEqual({ success: true });
      expect(prisma.contactMessage.create).not.toHaveBeenCalled();
    });

    it("boş (yalnızca boşluk) bal küpü alanı normal mesajı engellemez", async () => {
      await service.send({ ...valid, website: "   " });
      expect(prisma.contactMessage.create).toHaveBeenCalledTimes(1);
    });
  });

  describe("giriş doğrulaması", () => {
    it("aydınlatma onayı olmadan, kısa mesajla veya geçersiz e-postayla reddeder", () => {
      expect(SendContactMessageInputSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
      expect(SendContactMessageInputSchema.safeParse({ ...valid, message: "kısa" }).success).toBe(false);
      expect(SendContactMessageInputSchema.safeParse({ ...valid, email: "yok" }).success).toBe(false);
      expect(SendContactMessageInputSchema.safeParse({ ...valid, message: "x".repeat(2001) }).success).toBe(false);
      expect(SendContactMessageInputSchema.safeParse(valid).success).toBe(true);
    });
  });

  describe("list / setHandled", () => {
    const row = {
      id: "m1",
      name: "A",
      email: "a@example.com",
      topic: "TECHNICAL",
      message: "mesaj mesaj mesaj",
      handledAt: null,
      createdAt: new Date("2026-12-01T10:00:00Z"),
    };

    it("yalnızca açık olanları isteğe bağlı listeler ve tarihleri ISO'ya çevirir", async () => {
      prisma.contactMessage.findMany.mockResolvedValue([row]);
      const result = await service.list({ onlyOpen: true, limit: 50 });
      expect(prisma.contactMessage.findMany).toHaveBeenCalledWith({
        where: { handledAt: null },
        orderBy: { createdAt: "desc" },
        take: 50,
      });
      expect(result[0]).toMatchObject({ id: "m1", handledAt: null, createdAt: "2026-12-01T10:00:00.000Z" });

      await service.list({ onlyOpen: false, limit: 10 });
      expect(prisma.contactMessage.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: {} }));
    });

    it("çözüldü olarak işaretler ve geri alır; olmayan mesajda hata verir", async () => {
      const now = new Date("2026-12-05T00:00:00Z");
      prisma.contactMessage.findUnique.mockResolvedValue(row);
      prisma.contactMessage.update.mockResolvedValue({ ...row, handledAt: now });

      const done = await service.setHandled({ id: "m1", handled: true }, now);
      expect(prisma.contactMessage.update).toHaveBeenCalledWith({ where: { id: "m1" }, data: { handledAt: now } });
      expect(done.handledAt).toBe(now.toISOString());

      await service.setHandled({ id: "m1", handled: false }, now);
      expect(prisma.contactMessage.update).toHaveBeenLastCalledWith({ where: { id: "m1" }, data: { handledAt: null } });

      prisma.contactMessage.findUnique.mockResolvedValue(null);
      await expect(service.setHandled({ id: "yok", handled: true })).rejects.toBeInstanceOf(ContactMessageNotFoundError);
    });
  });

  describe("purgeOld", () => {
    it("yalnızca 1 yıldan eski çözümlenmiş mesajları siler", async () => {
      prisma.contactMessage.deleteMany.mockResolvedValue({ count: 4 });
      const now = new Date("2026-12-10T00:00:00Z");
      const count = await service.purgeOld(now);
      expect(count).toBe(4);
      expect(prisma.contactMessage.deleteMany).toHaveBeenCalledWith({
        where: { handledAt: { lt: new Date("2025-12-10T00:00:00Z") } },
      });
    });
  });
});
