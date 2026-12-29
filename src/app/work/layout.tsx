import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Work",
  description: "Selected AI/ML and web projects by Hrithik: architecture guidance, legal AI, fraud detection, an AI ERP assistant and more.",
  alternates: { canonical: "/work" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
