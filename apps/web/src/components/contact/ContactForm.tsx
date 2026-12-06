"use client";

import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Send } from "lucide-react";
import {
  CONTACT_TOPIC_LABELS,
  SendContactMessageInputSchema,
  type ContactTopic,
  type SendContactMessageInput,
} from "@fit-sihirbaz/shared";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const selectClass =
  "flex h-10 w-full rounded-xl border border-input bg-white px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const MAX_MESSAGE = 2000;

export function ContactForm({ defaultTopic = "GENERAL" }: { defaultTopic?: ContactTopic }) {
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const sendMutation = trpc.contact.send.useMutation();

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SendContactMessageInput>({
    resolver: zodResolver(SendContactMessageInputSchema),
    defaultValues: { topic: defaultTopic, consent: false as unknown as true, website: "" },
  });
  const messageLength = watch("message")?.length ?? 0;

  async function onSubmit(values: SendContactMessageInput) {
    setServerError(null);
    try {
      await sendMutation.mutateAsync(values);
      setSent(true);
      reset({ topic: defaultTopic, consent: false as unknown as true, website: "" });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Mesaj gönderilemedi");
    }
  }

  if (sent) {
    return (
      <Card className="flex flex-col items-center gap-3 p-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lime text-forest">
          <CheckCircle2 className="h-7 w-7" />
        </span>
        <h2 className="font-display text-2xl font-extrabold">Mesajın bize ulaştı</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Teşekkürler. Yazdığın e-posta adresine dönüş yapacağız.
        </p>
        <Button variant="outline" onClick={() => setSent(false)}>
          Yeni mesaj yaz
        </Button>
      </Card>
    );
  }

  return (
    <Card className="p-6 sm:p-8">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="contact-name">Adın soyadın</Label>
            <Input id="contact-name" autoComplete="name" {...register("name")} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contact-email">E-posta</Label>
            <Input id="contact-email" type="email" autoComplete="email" {...register("email")} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="contact-topic">Konu</Label>
          <select id="contact-topic" className={selectClass} {...register("topic")}>
            {(Object.keys(CONTACT_TOPIC_LABELS) as ContactTopic[]).map((topic) => (
              <option key={topic} value={topic}>
                {CONTACT_TOPIC_LABELS[topic]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="contact-message">Mesajın</Label>
            <span className={`text-xs ${messageLength > MAX_MESSAGE ? "text-destructive" : "text-muted-foreground"}`}>
              {messageLength}/{MAX_MESSAGE}
            </span>
          </div>
          <Textarea id="contact-message" rows={6} {...register("message")} />
          {errors.message && <p className="text-sm text-destructive">{errors.message.message}</p>}
        </div>

        {/* Bal küpü: insanlar görmez, botlar doldurur */}
        <div aria-hidden className="absolute -left-[9999px] top-auto h-0 w-0 overflow-hidden">
          <label htmlFor="contact-website">Web sitesi</label>
          <input id="contact-website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
        </div>

        <Controller
          control={control}
          name="consent"
          render={({ field }) => (
            <label className="flex items-start gap-2 text-sm">
              <Checkbox
                checked={field.value === true}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                className="mt-0.5"
              />
              <span>
                <Link href="/kvkk-aydinlatma" target="_blank" className="text-primary hover:underline">
                  KVKK Aydınlatma Metni
                </Link>
                &apos;ni okudum; mesajımın yanıtlanması için adımın ve e-postamın kullanılmasını kabul ediyorum.
              </span>
            </label>
          )}
        />
        {errors.consent && <p className="text-sm text-destructive">{errors.consent.message}</p>}

        {serverError && <p className="text-sm text-destructive">{serverError}</p>}
        <Button type="submit" size="lg" disabled={isSubmitting} className="w-full sm:w-auto">
          <Send className="mr-2 h-4 w-4" />
          {isSubmitting ? "Gönderiliyor..." : "Mesajı gönder"}
        </Button>
      </form>
    </Card>
  );
}
