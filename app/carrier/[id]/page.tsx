"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation"; // ⬅ NEW
import { supabase } from "../../../lib/supabaseClient";
import Header from "../../components/Header";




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
  const router = useRouter(); // ⬅ NEW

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
    <main style={{ maxWidth: 720, margin: "40px auto", padding: 16 }}>
      {/* HEADER */}
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0 }}>
          Carrier Ratings
        </h1>

        <div>
          {user ? (
            <div style={{ fontSize: 14 }}>
              <span style={{ marginRight: 8 }}>{user.email}</span>
              <button
                onClick={handleLogout}
                style={{
                  padding: "4px 8px",
                  borderRadius: 4,
                  border: "1px solid #ccc",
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
                style={{ padding: 4, fontSize: 14 }}
              />
              <button
                type="submit"
                style={{
                  padding: "4px 8px",
                  borderRadius: 4,
                  border: "1px solid #ccc",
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
            border: "1px solid #ccc",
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
            border: "1px solid #ccc",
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
          border: "1px solid #ddd",
          borderRadius: 6,
          marginBottom: 16,
          maxWidth: 400,
        }}
      >
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>Add Carrier</h2>
        {!user && (
          <p style={{ fontSize: 13, marginBottom: 8 }}>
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
              style={{ width: "100%", padding: 6, marginTop: 4 }}
              placeholder="e.g. Landstar, CH Robinson"
            />
          </div>
          <div>
            <div style={{ fontSize: 14 }}>MC # (optional)</div>
            <input
              value={newMc}
              onChange={(e) => setNewMc(e.target.value)}
              style={{ width: "100%", padding: 6, marginTop: 4 }}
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
          border: "1px solid #ddd",
          borderRadius: 6,
          marginBottom: 24,
          maxWidth: 400,
        }}
      >
        <h2 style={{ fontSize: 18, marginBottom: 8 }}>Rate a Carrier</h2>

        {!user && (
          <p style={{ fontSize: 13, marginBottom: 8 }}>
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
              style={{ width: "100%", padding: 6, marginTop: 4 }}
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
              style={{ width: "100%", padding: 6, marginTop: 4 }}
            />
          </div>

          <div>
            <div style={{ fontSize: 14 }}>Comment</div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              style={{ width: "100%", padding: 6, marginTop: 4 }}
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
                border: "1px solid #eee",
                borderRadius: 4,
                padding: 10,
                marginBottom: 8,
                cursor: "pointer",
              }}
              onClick={() => router.push(`/carrier/${c.id}`)} // ⬅ NEW
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 4,
                }}
              >
                <strong>{c.name}</strong>{" "}
                {c.mc_number && <span>(MC: {c.mc_number})</span>}
                <div>Avg: {avgDisplay(c)}</div>
              </div>
              <div>Total ratings: {c.ratings?.length || 0}</div>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
