import type { Metadata } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./globals.css";
import Navbar from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Job Agent",
  description: "Local review UI for the LinkedIn job-search pipeline.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-bs-theme="light">
      <body>
        <Navbar />
        <main className="container-fluid px-4 pb-5">{children}</main>
      </body>
    </html>
  );
}
