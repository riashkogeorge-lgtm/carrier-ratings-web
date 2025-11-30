"use client";

import { useRouter } from "next/navigation";

export default function Header() {
  const router = useRouter();

  return (
    <header
      style={{
        width: "100%",
        padding: "16px",
        marginBottom: "20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottom: "1px solid #e5e7eb",
      }}
    >
      {/* Logo */}
      <div
        onClick={() => router.push("/")}
        style={{
          fontSize: "22px",
          fontWeight: 800,
          cursor: "pointer",
        }}
      >
        Carrier<span style={{ color: "#facc15" }}>Ratings</span>
      </div>

      {/* Navigation */}
      <nav style={{ display: "flex", gap: "16px", fontSize: "14px" }}>
        <span
          onClick={() => router.push("/")}
          style={{ cursor: "pointer" }}
        >
          Home
        </span>
      </nav>
    </header>
  );
}
