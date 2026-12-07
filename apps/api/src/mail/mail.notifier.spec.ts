import { MailNotifier } from "./mail.notifier";
import type { MailProvider } from "./mail.provider";

describe("MailNotifier", () => {
  let mail: { send: jest.Mock };
  let notifier: MailNotifier;

  beforeEach(() => {
    mail = { send: jest.fn().mockResolvedValue(undefined) };
    notifier = new MailNotifier(mail as unknown as MailProvider);
  });

  it("hoş geldin e-postasını rolüne göre gönderir", async () => {
    await notifier.welcome("ayse@example.com", { firstName: "Ayşe", role: "DIETITIAN" });
    const sent = mail.send.mock.calls[0][0];
    expect(sent.to).toBe("ayse@example.com");
    expect(sent.subject).toContain("Ayşe");
    expect(sent.html).toContain("Profilimi tamamla");
  });

  it("yeni plan e-postası diyetisyen, plan adı ve hedef kaloriyi içerir", async () => {
    await notifier.dietPlanReady("yusuf@example.com", {
      clientFirstName: "Yusuf",
      dietitianName: "Dyt. Ceren Rodoplu",
      planTitle: "Kas kazanımı",
      targetCalories: 2800,
      startDate: "8 Aralık 2026",
    });
    const sent = mail.send.mock.calls[0][0];
    expect(sent.html).toContain("Dyt. Ceren Rodoplu");
    expect(sent.html).toContain("2800 kcal");
  });

  it("randevu hatırlatma: görüşme bağlantısı varsa düğme ona gider, yoksa randevular sayfasına", async () => {
    const base = { firstName: "Yusuf", dietitianName: "Dyt. X", whenText: "8 Aralık Salı 14:00", kind: "ONLINE" as const };
    await notifier.appointmentReminder("a@example.com", { ...base, meetingLink: "https://meet.example.com/x" });
    await notifier.appointmentReminder("b@example.com", { ...base, appointmentsPath: "/diyetisyen/randevular" });
    expect(mail.send.mock.calls[0][0].html).toContain("https://meet.example.com/x");
    expect(mail.send.mock.calls[1][0].html).toContain("/diyetisyen/randevular");
  });

  it("kullanıcı girdisini HTML'de kaçırır", async () => {
    await notifier.welcome("a@example.com", { firstName: "<b>x</b>", role: "CLIENT" });
    expect(mail.send.mock.calls[0][0].html).not.toContain("<b>x</b>");
  });

  it("gönderim hata verse de istisna fırlatmaz", async () => {
    mail.send.mockRejectedValue(new Error("Resend kapalı"));
    await expect(notifier.welcome("a@example.com", { firstName: "A", role: "CLIENT" })).resolves.toBeUndefined();
  });
});
