"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Dashboard", icon: "bi-grid" },
  { href: "/preferences", label: "Preferences", icon: "bi-sliders" },
  { href: "/agents", label: "Agents & Skills", icon: "bi-robot" },
  { href: "/history", label: "History", icon: "bi-clock-history" },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <nav className="navbar navbar-expand-lg bg-white border-bottom shadow-sm mb-4">
      <div className="container-fluid px-4">
        <Link className="navbar-brand fw-semibold" href="/">
          <i className="bi bi-briefcase-fill me-2" />
          Job Agent
        </Link>
        <div className="d-flex gap-2 ms-auto">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`btn btn-sm ${
                pathname === link.href ? "btn-primary" : "btn-outline-secondary"
              }`}
            >
              <i className={`bi ${link.icon} me-1`} />
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
