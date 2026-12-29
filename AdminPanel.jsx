"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const STATUS_LABEL = { pending: "En attente", validated: "Validé", rejected: "Rejeté" };
const FILTERS = [
  { key: "pending", label: "En attente" },
  { key: "validated", label: "Validés" },
  { key: "rejected", label: "Rejetés" },
  { key: "all", label: "Tous" }
];

function formatDate(iso) {
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function csvCell(value) {
  const text = String(value ?? "").replace(/^[=+\-@]/, "'$&");
  return `"${text.replace(/"/g, '""')}"`;
}

export default function AdminPanel() {
  const [auth, setAuth] = useState("loading");
  const [payments, setPayments] = useState([]);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("pending");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/payments", { cache: "no-store" });
      if (res.status === 401) {
        setAuth("login");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Erreur de chargement.");
        return;
      }
      setPayments(data.payments);
      setAuth("ok");
    } catch {
      setError("Impossible de joindre le serveur.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (auth !== "ok") return;
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, [auth, load]);

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.message || "Connexion impossible.");
      return;
    }
    setPassword("");
    await load();
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setPayments([]);
    setAuth("login");
  }

  async function setStatus(payment, status) {
    if (status === "rejected" && !window.confirm(`Rejeter le paiement de ${payment.fullName} ?`)) return;
    setBusy(payment.reference);
    setError("");
    try {
      const res = await fetch(`/api/admin/payments/${encodeURIComponent(payment.reference)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setAuth("login");
        return;
      }
      if (!res.ok) throw new Error(data.message || "Mise à jour impossible.");
      setPayments((prev) => prev.map((p) => (p.reference === payment.reference ? data.payment : p)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  const stats = useMemo(() => {
    const validated = payments.filter((p) => p.status === "validated");
    return {
      pending: payments.filter((p) => p.status === "pending").length,
      validated: validated.length,
      validatedTotal: validated.reduce((sum, p) => sum + p.total, 0),
      rejected: payments.filter((p) => p.status === "rejected").length
    };
  }, [payments]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payments.filter((p) => {
      if (filter !== "all" && p.status !== filter) return false;
      if (!q) return true;
      return [p.fullName, p.reference, p.transactionId, p.waveNumber, p.filiere].some((v) => String(v).toLowerCase().includes(q));
    });
  }, [payments, filter, query]);

  function exportCsv() {
    const header = ["Référence", "Date", "Nom", "Catégorie", "Filière", "Mois", "Montant (F)", "Numéro Wave", "ID transaction", "Statut"];
    const rows = visible.map((p) => [
      p.reference, formatDate(p.createdAt), p.fullName, p.categoryLabel, p.filiere,
      p.months.join(", "), p.total, p.waveNumber, p.transactionId, STATUS_LABEL[p.status]
    ]);
    const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `cotisations-aegcm-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <header className="navbar">
        <a href="/" className="brand-title">AEGCM-<span>ADMIN</span></a>
        <nav className="nav-actions">
          <a href="/" className="nav-btn">Voir le site</a>
          {auth === "ok" && (
            <button type="button" className="nav-btn" onClick={handleLogout}>Déconnexion</button>
          )}
        </nav>
      </header>

      <main className="main-container admin-container">
        {auth === "loading" && <p className="helper-text">Chargement…</p>}

        {auth === "login" && (
          <section className="form-card active admin-login">
            <div className="form-header"><h2>Espace trésorière</h2></div>
            <form onSubmit={handleLogin}>
              <div className="field-group" style={{ marginBottom: "1.25rem" }}>
                <label htmlFor="adminPassword">Mot de passe</label>
                <input
                  type="password"
                  id="adminPassword"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  autoFocus
                  style={{ width: "100%", padding: "0.85rem 1rem", borderRadius: 12, border: "1px solid #cbd5e1", fontFamily: "inherit" }}
                />
              </div>
              {error && <div className="form-error" role="alert">{error}</div>}
              <button type="submit" className="pay-wave-btn">Se connecter</button>
            </form>
          </section>
        )}

        {auth === "ok" && (
          <>
            <div className="admin-stats">
              <div className="stat-card"><span>En attente</span><strong>{stats.pending}</strong></div>
              <div className="stat-card"><span>Validés</span><strong>{stats.validated}</strong></div>
              <div className="stat-card"><span>Total validé</span><strong>{stats.validatedTotal} F</strong></div>
              <div className="stat-card"><span>Rejetés</span><strong>{stats.rejected}</strong></div>
            </div>

            <div className="admin-toolbar">
              <div className="admin-filters">
                {FILTERS.map((f) => (
                  <button key={f.key} type="button" className={`nav-btn${filter === f.key ? " active" : ""}`} onClick={() => setFilter(f.key)}>
                    {f.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                className="admin-search"
                placeholder="Rechercher (nom, référence, ID transaction…)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button type="button" className="print-btn" onClick={load}>Actualiser</button>
              <button type="button" className="print-btn" onClick={exportCsv} disabled={visible.length === 0}>Exporter (CSV)</button>
            </div>

            {error && <div className="notice error">{error}</div>}

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Date</th><th>Membre</th><th>Détail</th><th>Montant</th>
                    <th>Wave (payeur)</th><th>ID transaction</th><th>Statut</th><th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 && (
                    <tr><td colSpan={9} className="admin-empty">Aucune cotisation dans cette vue.</td></tr>
                  )}
                  {visible.map((p) => (
                    <tr key={p.reference}>
                      <td>{formatDate(p.createdAt)}<br /><small>{p.reference}</small></td>
                      <td><strong>{p.fullName}</strong><br /><small>{p.filiere}</small></td>
                      <td>{p.categoryLabel}<br /><small>{p.months.join(", ")}</small></td>
                      <td><strong>{p.total} F</strong></td>
                      <td>{p.waveNumber}</td>
                      <td><code>{p.transactionId}</code></td>
                      <td><span className={`badge ${p.status}`}>{STATUS_LABEL[p.status]}</span></td>
                      <td>
                        <div className="admin-actions">
                          {p.status !== "validated" && (
                            <button type="button" className="ok-btn" disabled={busy === p.reference} onClick={() => setStatus(p, "validated")}>Valider</button>
                          )}
                          {p.status !== "rejected" && (
                            <button type="button" className="no-btn" disabled={busy === p.reference} onClick={() => setStatus(p, "rejected")}>Rejeter</button>
                          )}
                          {p.status !== "pending" && (
                            <button type="button" className="undo-btn" disabled={busy === p.reference} onClick={() => setStatus(p, "pending")}>Annuler</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </>
  );
}
