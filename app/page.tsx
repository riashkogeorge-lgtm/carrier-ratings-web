"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../lib/supabaseClient";

type Rating = {
  carrier_id: string;
  score: number;
  comment: string | null;
  user_id: string | null;
};

type Carrier = {
  id: string;
  name: string;
  mc_number: string | null;
  ratings?: Rating[];
};

export default function Home() {
  const router = useRouter();

  const [carriers, setCarriers] = useState<Carrier[]>([]);
  const [selectedCarrierId, setSelectedCarrierId] = useState<string>("");
  const [score, setScore] = useState(10);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);

  const [user, setUser] = useState<any>(null);
  const [authEmail, setAuthEmail] = useState("");

  // Search + sort
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"rating" | "count" | "name">("rating");

  // Add carrier form
  const [newName, setNewName] = useState("");
  const [newMc, setNewMc] = useState("");

  // Dark mode
  const [darkMode, setDarkMode] = useState(false);

  // Theme values based on dark/light mode
  const bgColor = darkMode ? "#020617" : "#ffffff"; // slate-950 / white
  const textColor = darkMode ? "#e5e7eb" : "#111827"; // slate-200 / gray-900
  const cardBg = darkMode ? "#020617" : "#ffffff";
  const borderColor = darkMode ? "#1f2937" : "#dddddd"; // slate-800 / light gray
  const inputBg = darkMode ? "#020617" : "#ffffff";
  const inputBorder = darkMode ? "#374151" : "#cccccc";
  const subtleText = darkMode ? "#9ca3af" : "#6b7280";

  // Load theme preference from localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("carrierRatingsDarkMode");
      if (saved === "true") setDarkMode(true);
    }
  }, []);

  // Save theme preference
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        "carrierRatingsDarkMode",
        darkMode ? "true" : "false"
      );
    }
  }, [darkMode]);

const loadUser = async () => {
  const { data } = await supabase.auth.getUser();
  setUser(data?.user || null);
};


  const loadData = async () => {
    setInitialLoading(true);
    setMsg(null);

    const { data: carriersData, error: carriersErr } = await supabase
      .from("carriers")
      .select("id, name, mc_number");

    if (carriersErr) {
      console.error(carriersErr);
      setMsg("Failed to load carriers.");
      setInitialLoading(false);
      return;
    }

    const { data: ratingsData, error: ratingsErr } = await supabase
      .from("ratings")
      .select("carrier_id, score, comment, user_id");

    if (ratingsErr) {
      console.error(ratingsErr);
      setMsg("Failed to load ratings.");
      setInitialLoading(false);
      return;
    }

    const combined: Carrier[] = (carriersData || []).map((c) => ({
      ...c,
      ratings: (ratingsData || []).filter((r) => r.carrier_id === c.id),
    }));

    setCarriers(combined);

    if (combined.length > 0 && !selectedCarrierId) {
      setSelectedCarrierId(combined[0].id);
    }

    setInitialLoading(false);
  };

  useEffect(() => {
    loadUser();
    loadData();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);

    if (!authEmail.trim()) {
      setMsg("Enter email");
      return;
    }

    const { error } = await supabase.auth.signInWithOtp({
      email: authEmail.trim(),
      options: { emailRedirectTo: window.location.origin },
    });

    if (error) {
      console.error(error);
      setMsg("Error sending login link.");
      return;
    }

    setMsg("Login link sent.");
    setAuthEmail("");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setMsg("Logged out.");
  };

  const submitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);

    if (!user) {
      setMsg("Log in to submit a rating.");
      return;
    }

    if (!selectedCarrierId) {
      setMsg("Select a carrier.");
      return;
    }

    setLoading(true);

    // Check if user already rated this carrier
    const { data: existing, error: existingErr } = await supabase
      .from("ratings")
      .select("*")
      .eq("carrier_id", selectedCarrierId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existingErr && existingErr.code !== "PGRST116") {
      console.error(existingErr);
    }

    let error = null;

    if (existing) {
      const { error: updateErr } = await supabase
        .from("ratings")
        .update({ score, comment: comment.trim() || null })
        .eq("carrier_id", selectedCarrierId)
        .eq("user_id", user.id);

      error = updateErr;
    } else {
      const { error: insertErr } = await supabase.from("ratings").insert({
        carrier_id: selectedCarrierId,
        score,
        comment: comment.trim() || null,
        user_id: user.id,
      });

      error = insertErr;
    }

    setLoading(false);

    if (error) {
      console.error(error);
      setMsg("Error saving rating.");
    } else {
      setMsg("Rating saved.");
      setComment("");
      setScore(10);
      loadData();
    }
  };

  const addCarrier = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);

    if (!user) {
      setMsg("Log in to add carriers.");
      return;
    }

    if (!newName.trim()) {
      setMsg("Carrier name is required.");
      return;
    }

    const { error } = await supabase.from("carriers").insert({
      name: newName.trim(),
      mc_number: newMc.trim() || null,
    });

    if (error) {
      console.error(error);
      setMsg("Error adding carrier.");
    } else {
      setMsg("Carrier added.");
      setNewName("");
      setNewMc("");
      await loadData();
    }
  };

  // Average as number for sorting
  const avgNumber = (carrier: Carrier): number | null => {
    if (!carrier.ratings || carrier.ratings.length === 0) return null;
    const total = carrier.ratings.reduce((a, b) => a + b.score, 0);
    return total / carrier.ratings.length;
  };

  const avgDisplay = (carrier: Carrier) => {
    const val = avgNumber(carrier);
    if (val === null) return "-";
    return val.toFixed(1);
  };

  // Filter & sort carriers
  const visibleCarriers = [...carriers]
    .filter((c) => {
      const term = searchTerm.toLowerCase().trim();
      if (!term) return true;
      const nameMatch = c.name.toLowerCase().includes(term);
      const mcMatch = (c.mc_number || "").toLowerCase().includes(term);
      return nameMatch || mcMatch;
    })
    .sort((a, b) => {
      if (sortBy === "rating") {
        const aAvg = avgNumber(a) ?? 0;
        const bAvg = avgNumber(b) ?? 0;
        return bAvg - aAvg;
      }
      if (sortBy === "count") {
        const aCount = a.ratings?.length || 0;
        const bCount = b.ratings?.length || 0;
        return bCount - aCount;
      }
      return a.name.localeCompare(b.name);
    });

  return (
    <main
      style={{
        maxWidth: 960,
        margin: "40px auto",
        padding: 16,
        backgroundColor: bgColor,
        color: textColor,
        minHeight: "100vh",
        transition: "background-color 0.2s, color 0.2s",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
      }}
    >
      {/* HEADER WITH LOGO + DARK MODE + AUTH */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {/* Logo */}
          <div
            style={{
              fontWeight: 800,
              fontSize: 20,
              letterSpacing: 0.5,
              cursor: "pointer",
            }}
            onClick={() => router.push("/")}
          >
            Carrier<span style={{ color: "#facc15" }}>Ratings</span>
          </div>
          {/* Simple nav label */}
          <nav
            style={{
              marginLeft: 16,
              fontSize: 14,
              color: subtleText,
            }}
          >
            <span>All Carriers</span>
          </nav>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {/* Dark mode toggle */}
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            style={{
              padding: "4px 8px",
              borderRadius: 999,
              border: `1px solid ${borderColor}`,
              backgroundColor: cardBg,
              color: textColor,
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            {darkMode ? "☀ Light" : "🌙 Dark"}
          </button>

          {/* Auth */}
          {user ? (
            <div style={{ fontSize: 14, display: "flex", gap: 6 }}>
              <span style={{ color: subtleText }}>{user.email}</span>
              <button
                onClick={handleLogout}
                style={{
                  padding: "4px 8px",
                  borderRadius: 4,
                  border: `1px solid ${borderColor}`,
                  backgroundColor: cardBg,
                  color: textColor,
                  cursor: "pointer",
                }}
              >
                Log out
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleLogin}
              style={{ display: "flex", gap: 4, fontSize: 14 }}
            >
              <input
                type="email"
                placeholder="Email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                style={{
                  padding: 4,
                  fontSize: 14,
                  borderRadius: 4,
                  border: `1px solid ${inputBorder}`,
                  backgroundColor: inputBg,
                  color: textColor,
                }}
              />
              <button
                type="submit"
                style={{
                  padding: "4px 8px",
                  borderRadius: 4,
                  border: `1px solid ${borderColor}`,
                  backgroundColor: cardBg,
                  color: textColor,
                  cursor: "pointer",
                }}
              >
                Login
              </button>
            </form>
          )}
        </div>
      </header>

      {/* TOOLBAR */}
      <section
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <input
          placeholder="Search carriers by name or MC..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            flex: 1,
            minWidth: 200,
            padding: 6,
            borderRadius: 4,
            border: `1px solid ${inputBorder}`,
            backgroundColor: inputBg,
            color: textColor,
          }}
        />
        <select
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as "rating" | "count" | "name")
          }
          style={{
            padding: 6,
            borderRadius: 4,
            border: `1px solid ${inputBorder}`,
            backgroundColor: inputBg,
            color: textColor,
            minWidth: 160,
          }}
        >
          <option value="rating">Highest Rated</option>
          <option value="count">Most Ratings</option>
          <option value="name">Name A–Z</option>
        </select>
      </section>

      {msg && <p style={{ marginBottom: 16 }}>{msg}</p>}

      {/* ADD CARRIER */}
      <section
        style={{
          padding: 12,
          border: `1px solid ${borderColor}`,
          borderRadius: 6,
          marginBottom: 16,
          maxWidth: 400,
          backgroundColor: cardBg,
        }}
      >
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>Add Carrier</h2>
        {!user && (
          <p style={{ fontSize: 13, marginBottom: 8, color: subtleText }}>
            Log in to add new carriers.
          </p>
        )}
        <form
          onSubmit={addCarrier}
          style={{
            display: "grid",
            gap: 8,
            maxWidth: 400,
          }}
        >
          <div>
            <div style={{ fontSize: 14 }}>Name *</div>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              style={{
                width: "100%",
                padding: 6,
                marginTop: 4,
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                backgroundColor: inputBg,
                color: textColor,
              }}
              placeholder="e.g. Landstar, CH Robinson"
            />
          </div>
          <div>
            <div style={{ fontSize: 14 }}>MC # (optional)</div>
            <input
              value={newMc}
              onChange={(e) => setNewMc(e.target.value)}
              style={{
                width: "100%",
                padding: 6,
                marginTop: 4,
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                backgroundColor: inputBg,
                color: textColor,
              }}
              placeholder="e.g. 123456"
            />
          </div>
          <button
            type="submit"
            disabled={!user}
            style={{
              marginTop: 4,
              padding: "8px 12px",
              borderRadius: 4,
              border: "none",
              fontWeight: 600,
              opacity: !user ? 0.5 : 1,
              cursor: !user ? "not-allowed" : "pointer",
              width: "100%",
              backgroundColor: darkMode ? "#facc15" : "#111827",
              color: darkMode ? "#111827" : "#f9fafb",
            }}
          >
            Save Carrier
          </button>
        </form>
      </section>

      {/* RATE A CARRIER */}
      <section
        style={{
          padding: 12,
          border: `1px solid ${borderColor}`,
          borderRadius: 6,
          marginBottom: 24,
          maxWidth: 400,
          backgroundColor: cardBg,
        }}
      >
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>Rate a Carrier</h2>

        {!user && (
          <p style={{ fontSize: 13, marginBottom: 8, color: subtleText }}>
            Log in first to submit or update your rating.
          </p>
        )}

        <form
          onSubmit={submitRating}
          style={{
            display: "grid",
            gap: 8,
            maxWidth: 400,
          }}
        >
          <div>
            <div style={{ fontSize: 14 }}>Carrier</div>
            <select
              value={selectedCarrierId}
              onChange={(e) => setSelectedCarrierId(e.target.value)}
              style={{
                width: "100%",
                padding: 6,
                marginTop: 4,
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                backgroundColor: inputBg,
                color: textColor,
              }}
            >
              {carriers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.mc_number ? `(MC: ${c.mc_number})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div style={{ fontSize: 14 }}>Score (1–10)</div>
            <input
              type="number"
              min={1}
              max={10}
              value={score}
              onChange={(e) => setScore(Number(e.target.value))}
              style={{
                width: "100%",
                padding: 6,
                marginTop: 4,
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                backgroundColor: inputBg,
                color: textColor,
              }}
            />
          </div>

          <div>
            <div style={{ fontSize: 14 }}>Comment</div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              style={{
                width: "100%",
                padding: 6,
                marginTop: 4,
                borderRadius: 4,
                border: `1px solid ${inputBorder}`,
                backgroundColor: inputBg,
                color: textColor,
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading || !user}
            style={{
              marginTop: 4,
              padding: "8px 12px",
              borderRadius: 4,
              border: "none",
              fontWeight: 600,
              opacity: !user ? 0.5 : 1,
              cursor: !user ? "not-allowed" : "pointer",
              width: "100%",
              backgroundColor: darkMode ? "#facc15" : "#111827",
              color: darkMode ? "#111827" : "#f9fafb",
            }}
          >
            {loading ? "Saving..." : "Save Rating"}
          </button>
        </form>
      </section>

      {/* RATINGS OVERVIEW */}
      <section>
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>
          Carrier Ratings Overview
        </h2>

        {initialLoading ? (
          <p>Loading...</p>
        ) : visibleCarriers.length === 0 ? (
          <p>No carriers match your search.</p>
        ) : (
          visibleCarriers.map((c) => (
            <div
              key={c.id}
              style={{
                border: `1px solid ${borderColor}`,
                borderRadius: 4,
                padding: 10,
                marginBottom: 8,
                backgroundColor: cardBg,
                cursor: "pointer",
              }}
              onClick={() => router.push(`/carrier/${c.id}`)}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 4,
                }}
              >
                <div>
                  <strong>{c.name}</strong>{" "}
                  {c.mc_number && (
                    <span style={{ color: subtleText }}>
                      (MC: {c.mc_number})
                    </span>
                  )}
                </div>
                <div>Avg: {avgDisplay(c)}</div>
              </div>
              <div style={{ fontSize: 13, color: subtleText }}>
                Total ratings: {c.ratings?.length || 0} • Click for details
              </div>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
