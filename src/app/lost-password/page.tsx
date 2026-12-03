import type { Metadata } from "next";
import { emailConfigured } from "@/lib/email";
import { LostPasswordForm } from "./form";

export const metadata: Metadata = { title: "Lost password", robots: { index: false } };

export default function LostPasswordPage() {
  return <LostPasswordForm emailReady={emailConfigured()} />;
}
