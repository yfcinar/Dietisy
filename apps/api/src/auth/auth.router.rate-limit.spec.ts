import type { RateLimiterService } from "../rate-limit/rate-limiter.service";
import type { Context } from "../trpc/context";
import { createAuthRouter } from "./auth.router";
import type { AuthService } from "./auth.service";

// Gerçek sayaç davranışını taklit eden bellek içi sınırlayıcı (Redis gerekmez).
function createMemoryLimiter() {
  const counts = new Map<string, number>();
  const keys: string[] = [];
  return {
    keys,
    isAllowed: jest.fn(async (key: string, max: number) => {
      keys.push(key);
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return count <= max;
    }),
  };
}

function setup() {
  const service = {
    requestPasswordReset: jest.fn().mockResolvedValue(undefined),
    resetPassword: jest.fn().mockResolvedValue(undefined),
    verifyEmail: jest.fn().mockResolvedValue(undefined),
    sendVerificationEmail: jest.fn().mockResolvedValue(undefined),
  };
  const limiter = createMemoryLimiter();
  const authRouter = createAuthRouter(
    service as unknown as AuthService,
    limiter as unknown as RateLimiterService,
  );
  const callerFor = (ip: string, userId?: string) =>
    authRouter.createCaller({
      user: userId ? { id: userId, role: "CLIENT" } : null,
      req: { ip, cookies: {} },
      res: { cookie: jest.fn(), clearCookie: jest.fn() },
    } as unknown as Context);
  return { service, limiter, callerFor };
}

const tooMany = { code: "TOO_MANY_REQUESTS" };

describe("auth router hız sınırları", () => {
  it("aynı e-postaya 3'ten fazla sıfırlama maili göndermez ama yine başarılı döner", async () => {
    const { service, limiter, callerFor } = setup();

    // Her istek farklı IP'den: yalnızca e-posta sınırı devrede.
    for (let i = 0; i < 5; i++) {
      const email = i % 2 ? "Kisi@Ornek.com" : "kisi@ornek.com";
      await expect(callerFor(`10.0.0.${i}`).requestPasswordReset({ email })).resolves.toEqual({ success: true });
    }

    expect(service.requestPasswordReset).toHaveBeenCalledTimes(3);
    expect(limiter.keys.join(" ").toLowerCase()).not.toContain("ornek.com");
  });

  it("aynı IP'den 6. sıfırlama isteğini reddeder", async () => {
    const { service, callerFor } = setup();
    const caller = callerFor("1.2.3.4");

    for (let i = 0; i < 5; i++) {
      await caller.requestPasswordReset({ email: `kisi${i}@ornek.com` });
    }
    await expect(caller.requestPasswordReset({ email: "kisi6@ornek.com" })).rejects.toMatchObject(tooMany);

    expect(service.requestPasswordReset).toHaveBeenCalledTimes(5);
  });

  it("doğrulama e-postasını kullanıcı başına saatte 3 kez gönderir", async () => {
    const { service, callerFor } = setup();

    for (let i = 0; i < 3; i++) {
      await callerFor(`10.0.1.${i}`, "kullanici-1").resendVerificationEmail();
    }
    await expect(callerFor("10.0.1.9", "kullanici-1").resendVerificationEmail()).rejects.toMatchObject(tooMany);
    await callerFor("10.0.1.9", "kullanici-2").resendVerificationEmail();

    expect(service.sendVerificationEmail).toHaveBeenCalledTimes(4);
  });

  it("şifre belirleme ve e-posta doğrulamayı IP başına 10 denemeyle sınırlar", async () => {
    const { service, callerFor } = setup();
    const caller = callerFor("5.6.7.8");

    for (let i = 0; i < 10; i++) {
      await caller.resetPassword({ token: "kod", password: "YeniSifre123" });
      await caller.verifyEmail({ token: "kod" });
    }
    await expect(caller.resetPassword({ token: "kod", password: "YeniSifre123" })).rejects.toMatchObject(tooMany);
    await expect(caller.verifyEmail({ token: "kod" })).rejects.toMatchObject(tooMany);

    expect(service.resetPassword).toHaveBeenCalledTimes(10);
    expect(service.verifyEmail).toHaveBeenCalledTimes(10);
  });
});
