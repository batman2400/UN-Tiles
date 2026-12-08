"use client";

import { useState, FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Sparkles, ArrowRight } from "lucide-react";

interface ContactInfo {
  email: string;
  phone: string;
}

interface ServiceOption {
  value: string;
  label: string;
}

interface ContactFormProps {
  badge?: string;
  headline?: string;
  headlineAccent?: string;
  subheadline?: string;
  contactInfo?: ContactInfo;
  serviceOptions?: ServiceOption[];
  ctaLabel?: string;
}

interface FormData {
  name: string;
  company: string;
  email: string;
  phone: string;
  projectType: string;
  message: string;
}

const defaultProps: ContactFormProps = {
  badge: "Let's Connect",
  headline: "Materialize Your",
  headlineAccent: "Vision",
  subheadline:
    "Reach out to us to design and source the perfect tiles for your next project.",
  contactInfo: {
    email: "fade16022025@gmail.com",
    phone: "+94 77 350 8325",
  },
  serviceOptions: [
    { value: "Residential", label: "Residential" },
    { value: "Commercial", label: "Commercial" },
    { value: "Public Space", label: "Public Space" },
    { value: "Other", label: "Other" },
  ],
  ctaLabel: "Send My Inquiry",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ContactSolutionForm(
  props: ContactFormProps = defaultProps,
) {
  const {
    badge,
    headline,
    headlineAccent,
    subheadline,
    serviceOptions,
    ctaLabel,
  } = { ...defaultProps, ...props };

  const [form, setForm] = useState<FormData>({
    name: "",
    company: "",
    email: "",
    phone: "",
    projectType: "",
    message: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleChange = (field: keyof FormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();
    const trimmedMessage = form.message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setErrorMsg("Please enter your name, email address, and message.");
      return;
    }

    if (!EMAIL_RE.test(trimmedEmail)) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const payload = {
        ...form,
        name: trimmedName,
        email: trimmedEmail,
        message: trimmedMessage,
      };

      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setErrorMsg(data.error || "Something went wrong. Please try again.");
        return;
      }

      // Secondary Web3Forms email notification — never fail a DB-persisted inquiry
      const accessKey = process.env.NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY;
      if (accessKey) {
        try {
          const web3FormsRes = await fetch("https://api.web3forms.com/submit", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify({
              access_key: accessKey,
              subject: `New UN Tiles Inquiry from ${trimmedName}`,
              from_name: "UN Tiles Contact Form",
              name: trimmedName,
              email: trimmedEmail,
              company: form.company.trim() || "N/A",
              phone: form.phone.trim() || "N/A",
              projectType: form.projectType || "N/A",
              message: trimmedMessage,
            }),
          });

          const web3Data = await web3FormsRes.json().catch(() => null);
          if (!web3FormsRes.ok || !web3Data?.success) {
            if (process.env.NODE_ENV === "development") {
              console.error("Web3Forms submission failed", web3Data);
            }
          }
        } catch {
          // Ad-blocker or transient Web3Forms error; DB submission already succeeded
        }
      }

      setForm({
        name: "",
        company: "",
        email: "",
        phone: "",
        projectType: "",
        message: "",
      });
      setSuccess(true);
    } catch {
      setErrorMsg(
        "Unable to reach our servers. Please check your connection and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="flex items-center justify-center px-4 py-14 sm:py-16 md:py-24">
      <div className="grid w-full max-w-5xl grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-12">
        <div className="flex flex-col gap-6">
          {badge && (
            <Badge className="w-fit bg-accent/10 text-amber-800 border border-accent/25 px-3 py-1 rounded-full font-semibold uppercase tracking-widest text-[11px] gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-800" aria-hidden="true" />
              {badge}
            </Badge>
          )}

          <h2 className="text-on-surface text-3xl leading-tight font-display font-bold tracking-tight sm:text-4xl md:text-5xl">
            {headline}{" "}
            <span className="text-amber-800 block">{headlineAccent}</span>
          </h2>

          <p className="text-on-surface-variant max-w-sm text-base leading-relaxed">
            {subheadline}
          </p>

          <Separator className="bg-accent/40 my-2 w-16" />
        </div>

        <Card className="bg-surface-container-lowest border border-outline/25 rounded-3xl premium-shadow-lg ring-0">
          <CardContent className="flex flex-col gap-5 p-6 sm:p-8">
            {success ? (
              <div role="status" className="flex flex-col items-center justify-center text-center py-12 space-y-6">
                <div className="w-16 h-16 rounded-full bg-accent/10 flex items-center justify-center">
                  <CheckCircle className="w-8 h-8 text-amber-800" aria-hidden="true" />
                </div>
                <div className="space-y-3">
                  <p className="text-sm uppercase tracking-[0.2em] text-amber-800 font-semibold">
                    Inquiry Received
                  </p>
                  <h2 className="text-2xl md:text-3xl font-display font-bold tracking-tight text-on-surface">
                    Thank You
                  </h2>
                  <p className="text-on-surface-variant leading-relaxed max-w-sm">
                    An architectural consultant will be in touch shortly to discuss your project in detail.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSuccess(false)}
                  className="mt-4 rounded-xl min-h-11"
                >
                  Send Another Message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
                {errorMsg && (
                  <div role="alert" className="mb-1 p-4 bg-red-500/10 border border-red-500/20 text-red-700 text-sm rounded-xl">
                    {errorMsg}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="contact-name"
                      className="text-on-surface text-xs font-bold uppercase tracking-wider"
                    >
                      Full Name *
                    </Label>
                    <Input
                      id="contact-name"
                      required
                      maxLength={120}
                      autoComplete="name"
                      placeholder="Kasun Perera"
                      value={form.name}
                      onChange={(e) => handleChange("name", e.target.value)}
                      className="bg-surface-container-low/60 border border-outline/30 rounded-xl min-h-11 px-3.5 text-sm text-on-surface placeholder:text-outline-variant focus-visible:border-accent focus-visible:ring-accent/20"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="contact-company"
                      className="text-on-surface text-xs font-bold uppercase tracking-wider"
                    >
                      Company
                    </Label>
                    <Input
                      id="contact-company"
                      maxLength={120}
                      autoComplete="organization"
                      placeholder="Your Company"
                      value={form.company}
                      onChange={(e) => handleChange("company", e.target.value)}
                      className="bg-surface-container-low/60 border border-outline/30 rounded-xl min-h-11 px-3.5 text-sm text-on-surface placeholder:text-outline-variant focus-visible:border-accent focus-visible:ring-accent/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="contact-email"
                      className="text-on-surface text-xs font-bold uppercase tracking-wider"
                    >
                      Email Address *
                    </Label>
                    <Input
                      id="contact-email"
                      type="email"
                      required
                      maxLength={180}
                      autoComplete="email"
                      placeholder="kasun@example.com"
                      value={form.email}
                      onChange={(e) => handleChange("email", e.target.value)}
                      className="bg-surface-container-low/60 border border-outline/30 rounded-xl min-h-11 px-3.5 text-sm text-on-surface placeholder:text-outline-variant focus-visible:border-accent focus-visible:ring-accent/20"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="contact-phone"
                      className="text-on-surface text-xs font-bold uppercase tracking-wider"
                    >
                      Phone Number
                    </Label>
                    <Input
                      id="contact-phone"
                      type="tel"
                      maxLength={40}
                      autoComplete="tel"
                      placeholder="+94 77 ..."
                      value={form.phone}
                      onChange={(e) => handleChange("phone", e.target.value)}
                      className="bg-surface-container-low/60 border border-outline/30 rounded-xl min-h-11 px-3.5 text-sm text-on-surface placeholder:text-outline-variant focus-visible:border-accent focus-visible:ring-accent/20"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span
                    id="contact-project-type-label"
                    className="text-on-surface text-xs font-bold uppercase tracking-wider"
                  >
                    Project Type
                  </span>
                  <Select
                    value={form.projectType}
                    onValueChange={(val) => handleChange("projectType", val ?? "")}
                  >
                    <SelectTrigger
                      id="projectType"
                      aria-labelledby="contact-project-type-label"
                      className="w-full min-h-11 px-3.5 bg-surface-container-low/60 border border-outline/30 rounded-xl text-sm text-on-surface focus:border-accent focus:ring-accent/20"
                    >
                      <SelectValue placeholder="Choose a project type..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {(serviceOptions ?? []).map((opt) => (
                        <SelectItem
                          key={opt.value}
                          value={opt.value}
                          className="text-sm"
                        >
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label
                    htmlFor="contact-message"
                    className="text-on-surface text-xs font-bold uppercase tracking-wider"
                  >
                    Message *
                  </Label>
                  <Textarea
                    id="contact-message"
                    required
                    maxLength={2500}
                    placeholder="Tell us about your project, tile preferences, or timeline..."
                    rows={4}
                    value={form.message}
                    onChange={(e) => handleChange("message", e.target.value)}
                    className="bg-surface-container-low/60 border border-outline/30 rounded-xl px-3.5 py-2.5 text-sm text-on-surface placeholder:text-outline-variant resize-none focus-visible:border-accent focus-visible:ring-accent/20"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting || !form.name.trim() || !form.email.trim() || !form.message.trim()}
                  className="bg-zinc-900 text-white hover:bg-zinc-800 group mt-1 w-full min-h-11 h-auto rounded-xl py-4 text-xs font-semibold uppercase tracking-widest shadow-md transition-all disabled:opacity-50"
                >
                  {isSubmitting ? "Sending..." : ctaLabel}
                  {!isSubmitting && <ArrowRight className="ml-2 w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
