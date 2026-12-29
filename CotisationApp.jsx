"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CATEGORIES, FILIERES, MONTHS, isValidPhone } from "@/lib/config";

// Constantes de contact et de configuration de la trésorerie
const NUMERO_WAVE = "01 51 03 89 20";
const WHATSAPP_NUMBER = "2250151038920";
const WHATSAPP_DISPLAY = "+225 0151038920";
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  "Bonjour AEGCM Bureau Exécutif, j'ai besoin d'assistance concernant ma cotisation."
)}`;

// Lien marchand Wave sans montant fixe
const WAVE_LIEN = "https://pay.wave.com/m/M_ci_woXQ0Lbj1VvZ/c/ci/";
const ADMIN_VIEW = "Espace admin (Trésorière)";

// Montants Wave appliqués selon le type de cotisation (par mois)
const WAVE_UNIT_AMOUNTS = {
  etudiant: 206,
  bureau: 1010,
};

const emptyForm = {
  lastName: "",
  firstName: "",
  filiere: "",
  waveNumber: "",
  transactionId: "",
};

// Formate de manière tolérante les différents champs de date possibles
function formatPaymentDate(value) {
  if (!value) return "-";
  if (typeof value === "number") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleString("fr-FR");
  }
  const str = String(value).trim();
  if (!str) return "-";

  // Si c'est déjà une chaîne FR "JJ/MM/AAAA HH:MM:SS"
  if (/^\d{2}\/\d{2}\/\d{4}/.test(str)) {
    return str;
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleString("fr-FR");
  }
  return str;
}

function getItemRawDate(item) {
  return (
    item?.date ??
    item?.createdAt ??
    item?.created_at ??
    item?.timestamp ??
    item?.submittedAt ??
    ""
  );
}

export default function CotisationApp() {
  const formRef = useRef(null);

  // Navigation principale ("home" | "contact" | ADMIN_VIEW) et animation d'accueil
  const [view, setView] = useState("home");
  const [welcome, setWelcome] = useState("show");

  // État du formulaire de cotisation et du flux manuel en 2 étapes
  const [type, setType] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [months, setMonths] = useState([]);
  const [formError, setFormError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [waveOpened, setWaveOpened] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeType = type || "etudiant";
  const category = type ? CATEGORIES[type] : null;
  const unitAmount = category ? category.unitAmount : CATEGORIES.etudiant.unitAmount;
  const waveUnitAmount = WAVE_UNIT_AMOUNTS[activeType] ?? WAVE_UNIT_AMOUNTS.etudiant;
  const monthMultiplier = months.length;
  const calculatedWaveTotal = monthMultiplier * waveUnitAmount;

  // Fait disparaître progressivement la bannière de bienvenue après chargement
  useEffect(() => {
    const t1 = setTimeout(() => setWelcome("fade"), 2000);
    const t2 = setTimeout(() => setWelcome("done"), 2650);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  function goTo(nextView) {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function selectType(nextType) {
    setType(nextType);
    setFormError("");
    setSubmitSuccess("");
    setWaveOpened(false);
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  // Met à jour un champ texte ou sélecteur du formulaire
  function updateField(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  // Ajoute ou retire un mois sélectionné
  function toggleMonth(month) {
    setMonths((prev) => {
      const next = prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month];
      return MONTHS.filter((m) => next.includes(m));
    });
  }

  // Copie le numéro Wave dans le presse-papiers
  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(NUMERO_WAVE.replace(/\s/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
    }
  }

  // Valide les informations de base avant d'ouvrir Wave
  function validateBaseForm() {
    const valeur = calculatedWaveTotal;
    if (!form.lastName.trim() || !form.firstName.trim()) {
      return "Veuillez renseigner votre nom et votre prénom.";
    }
    if (!form.filiere) {
      return "Veuillez sélectionner votre filière.";
    }
    if (months.length === 0) {
      return "Veuillez sélectionner au moins un mois.";
    }
    if (!valeur || valeur < 100) {
      return "Montant invalide (minimum 100 FCFA).";
    }
    if (!isValidPhone(form.waveNumber.trim())) {
      return "Numéro Wave invalide : saisissez 10 chiffres (ex. 0700000000).";
    }
    return "";
  }

  // Étape 1 : ouvre Wave dans un nouvel onglet SANS enregistrer dans /api/payants
  function handleOpenWave() {
    setFormError("");
    setSubmitSuccess("");

    const errorMsg = validateBaseForm();
    if (errorMsg) {
      setFormError(errorMsg);
      return;
    }

    const separateur = WAVE_LIEN.includes("?") ? "&" : "?";
    const waveUrl = `${WAVE_LIEN}${separateur}amount=${calculatedWaveTotal}`;
    window.open(waveUrl, "_blank", "noopener,noreferrer");
    setWaveOpened(true);
  }

  // Étape 2 : enregistre la cotisation UNIQUEMENT après confirmation manuelle + ID transaction
  async function handleConfirmPayment(event) {
    if (event) event.preventDefault();
    setFormError("");
    setSubmitSuccess("");

    const errorMsg = validateBaseForm();
    if (errorMsg) {
      setFormError(errorMsg);
      return;
    }

    const txId = form.transactionId.trim();
    if (!/^[A-Za-z0-9_-]{6,40}$/.test(txId)) {
      setFormError("Veuillez saisir l'ID de transaction Wave (6 à 40 lettres ou chiffres) après paiement.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: activeType,
          fullName: `${form.lastName.trim()} ${form.firstName.trim()}`,
          filiere: form.filiere,
          months,
          waveNumber: form.waveNumber.trim(),
          transactionId: txId,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || "Impossible d'enregistrer la cotisation.");
      }
      const saved = await res.json();

      setSubmitSuccess(
        `Cotisation déclarée. Référence : ${saved.reference} (${months.join(", ")}, ${saved.total} F). En attente de vérification : faites une capture d'écran.`
      );
      setForm(emptyForm);
      setMonths([]);
      setWaveOpened(false);
    } catch (err) {
      setFormError(err?.message || "Erreur réseau lors de l'enregistrement.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      {/* Barre de navigation supérieure avec titre sur deux lignes et accès aux vues */}
      <header className="navbar">
        <a
          href="#accueil"
          className="brand-title"
          onClick={(e) => {
            e.preventDefault();
            goTo("home");
          }}
        >
          AEGCM-<span>TRÉSORERIE</span>
          <br />
          <span style={{ fontSize: "0.75em", display: "block", color: "#000000" }}>
            ESETEC YAMOUSSOUKRO
          </span>
        </a>
        <nav className="nav-actions" aria-label="Navigation principale">
          <button type="button" className={`nav-btn${view === "home" ? " active" : ""}`} onClick={() => goTo("home")}>
            Accueil
          </button>
          <button type="button" className={`nav-btn${view === "contact" ? " active" : ""}`} onClick={() => goTo("contact")}>
            Contact
          </button>
          <button
            type="button"
            className="nav-btn"
            style={{ backgroundColor: "#ea580c", color: "#ffffff", borderColor: "#ea580c" }}
            onClick={() => window.location.assign("/admin")}
          >
            {ADMIN_VIEW}
          </button>
        </nav>
      </header>

      <main className="main-container">
        {/* Vue Accueil : choix du type de cotisation et formulaire de paiement Wave manuel */}
        <div id="homeView" className={view === "home" ? "" : "hidden"}>
          <section className="hero-stage" aria-live="polite">
            {welcome !== "done" && (
              <div className={`welcome-banner${welcome === "fade" ? " fade-out" : ""}`}>
                Bienvenue dans AEGCM-TRÉSORERIE
              </div>
            )}

            {welcome === "done" && (
              <div className="choice-panel visible">
                <h1 className="choice-prompt">Choisissez la cotisation à effectuer</h1>
                <div className="cotisation-buttons">
                  <button
                    type="button"
                    className={`choice-btn btn-student${type === "etudiant" ? " selected" : ""}`}
                    onClick={() => selectType("etudiant")}
                  >
                    <span>COTISATIONS ÉTUDIANTS</span>
                    <span>(200F)</span>
                  </button>
                  <button
                    type="button"
                    className={`choice-btn btn-bureau${type === "bureau" ? " selected" : ""}`}
                    onClick={() => selectType("bureau")}
                  >
                    <span>COTISATIONS MEMBRE DU BUREAU</span>
                    <span>(1000F)</span>
                  </button>
                </div>

                <div className="logo-below-buttons">
                  <Image
                    src="/logo-aegcm.jpeg"
                    alt="Logo AEGCM — Amicale des Étudiants du Génie Civil et Minier"
                    width={205}
                    height={205}
                    priority
                  />
                </div>
              </div>
            )}
          </section>

          {/* Formulaire détaillé affiché après sélection d'une catégorie */}
          <section
            ref={formRef}
            className={`form-card${type ? " active" : ""}`}
            aria-label="Formulaire de cotisation"
          >
            <div className="form-header">
              <h2>{category ? category.formTitle : "Formulaire de cotisation"}</h2>
              <span className={`tarif-badge${type === "bureau" ? " bureau" : ""}`}>
                Tarif : {unitAmount} F / mois
              </span>
            </div>

            <form id="cotisationForm" onSubmit={handleConfirmPayment} noValidate>
              {/* Bloc numéro Wave de réception avec bouton copier */}
              <div className="amount-box" style={{ marginBottom: "1.25rem" }}>
                <div className="helper-text">Numéro Wave de réception</div>
                <div className="wave-number">{NUMERO_WAVE}</div>
                <button type="button" className="copy-btn" onClick={copyNumber}>
                  {copied ? "Numéro copié ✓" : "Copier le numéro"}
                </button>
              </div>

              <div className="form-grid">
                <div className="field-group">
                  <label htmlFor="lastName">Nom</label>
                  <input type="text" id="lastName" name="lastName" placeholder="Ex. Koné" value={form.lastName} onChange={updateField} />
                </div>

                <div className="field-group">
                  <label htmlFor="firstName">Prénom</label>
                  <input type="text" id="firstName" name="firstName" placeholder="Ex. Aminata" value={form.firstName} onChange={updateField} />
                </div>

                <div className="field-group full-width">
                  <label htmlFor="filiere">Filière</label>
                  <select id="filiere" name="filiere" value={form.filiere} onChange={updateField}>
                    <option value="">-- Sélectionnez votre filière --</option>
                    {FILIERES.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>

                <div className="field-group full-width">
                  <label>Mois (Janvier à Décembre)</label>
                  <span className="helper-text">Cliquez sur un ou plusieurs mois pour mettre à jour le montant suggéré.</span>
                  <div className="months-calendar">
                    {MONTHS.map((month) => {
                      const checked = months.includes(month);
                      return (
                        <label key={month} className={`month-chip${checked ? " checked" : ""}`}>
                          <input type="checkbox" name="months" value={month} checked={checked} onChange={() => toggleMonth(month)} />
                          {month}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="field-group full-width">
                  <label htmlFor="waveNumber">Votre numéro Wave (obligatoire)</label>
                  <input type="tel" id="waveNumber" name="waveNumber" placeholder="Ex. 0700000000" value={form.waveNumber} onChange={updateField} />
                </div>
              </div>

              <div className="summary-box">
                <div>
                  <div className="helper-text">
                    {months.length === 0
                      ? "Aucun mois sélectionné"
                      : `Mois (${months.length}) : ${months.join(", ")}`}
                  </div>
                  <div className="summary-total">
                    Montant Wave : {calculatedWaveTotal} F
                  </div>
                </div>
                <div className="merchant-badge">Étape 1 : Wave • Étape 2 : Preuve</div>
              </div>

              {/* Étape 1 : ouverture Wave sans écriture en base */}
              <button type="button" className="pay-wave-btn" onClick={handleOpenWave}>
                1. Payer avec Wave (nouvel onglet)
              </button>

              {/* Étape 2 : déclaration uniquement après paiement effectif */}
              <div
                style={{
                  marginTop: "1rem",
                  padding: "1rem",
                  borderRadius: "12px",
                  border: "1px solid #e5e7eb",
                  backgroundColor: "#f9fafb",
                }}
              >
                <div className="field-group" style={{ marginBottom: "0.75rem" }}>
                  <label htmlFor="transactionId">2. ID de transaction Wave (obligatoire après paiement)</label>
                  <span className="helper-text">
                    Si vous quittez Wave sans payer, n&apos;envoyez pas ce formulaire : rien ne sera enregistré.
                  </span>
                  <input
                    type="text"
                    id="transactionId"
                    name="transactionId"
                    placeholder="Ex. T123456789ABC"
                    value={form.transactionId}
                    onChange={updateField}
                  />
                </div>

                {waveOpened && (
                  <p className="helper-text" style={{ color: "#ea580c", marginBottom: "0.6rem" }}>
                    Wave est ouvert dans l&apos;autre onglet. Une fois le prélèvement effectué, saisissez l&apos;ID puis confirmez.
                  </p>
                )}

                {formError && (
                  <div className="form-error" role="alert" style={{ marginBottom: "0.75rem" }}>
                    {formError}
                  </div>
                )}

                {submitSuccess && (
                  <div
                    role="status"
                    style={{
                      marginBottom: "0.75rem",
                      padding: "0.75rem 1rem",
                      borderRadius: "8px",
                      backgroundColor: "#ecfdf5",
                      color: "#065f46",
                      border: "1px solid #a7f3d0",
                      fontWeight: 600,
                    }}
                  >
                    {submitSuccess}
                  </div>
                )}

                <button
                  type="submit"
                  className="back-home-btn"
                  disabled={isSubmitting}
                  style={{
                    width: "100%",
                    backgroundColor: "#111827",
                    color: "#ffffff",
                    borderColor: "#111827",
                  }}
                >
                  {isSubmitting ? "Enregistrement..." : "Confirmer mon paiement effectué"}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Vue Contact : informations du bureau exécutif, lien WhatsApp et retour accueil */}
        <section className={`contact-view${view === "contact" ? " active" : ""}`} aria-label="Contact Trésorerie AEGCM">
          <h2>Contact — Trésorerie AEGCM</h2>
          <p>
            Besoin d&apos;assistance pour votre cotisation ? Contactez directement la trésorerie de l&apos;association.
          </p>

          <div className="contact-cards">
            <div className="contact-item">
              <strong>Trésorerie Générale</strong>
              <span>AEGCM Bureau Exécutif</span>
            </div>
            <div className="contact-item">
              <strong>Téléphone / WhatsApp</strong>
              <span>{WHATSAPP_DISPLAY}</span>
            </div>
            <div className="contact-item">
              <strong>Numéro Wave</strong>
              <span>{NUMERO_WAVE}</span>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", justifyContent: "center", marginTop: "1.25rem" }}>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="back-home-btn"
              style={{
                backgroundColor: "#111827",
                color: "#ffffff",
                borderColor: "#111827",
                textDecoration: "none",
              }}
            >
              WhatsApp AEGCM Bureau Exécutif
            </a>
            <button
              type="button"
              className="back-home-btn"
              style={{ backgroundColor: "#ea580c", color: "#ffffff", borderColor: "#ea580c" }}
              onClick={() => goTo("home")}
            >
              Retour à l&apos;accueil
            </button>
          </div>
        </section>

        </main>

      {/* Pied de page compact sur fond noir avec accès WhatsApp */}
      <footer
        style={{
          marginTop: "2rem",
          backgroundColor: "#111827",
          color: "#ffffff",
          borderTop: "3px solid #ea580c",
          padding: "1.25rem 1.5rem 0.9rem",
          fontSize: "0.88rem",
        }}
      >
        <div
          style={{
            maxWidth: "1040px",
            margin: "0 auto",
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <Image
                src="/logo-aegcm.jpeg"
                alt="Logo AEGCM"
                width={44}
                height={44}
                style={{ borderRadius: "8px", objectFit: "cover" }}
              />
              <div>
                <div style={{ fontWeight: 700, color: "#ffffff" }}>AEGCM — ESETEC YAMOUSSOUKRO</div>
                <div style={{ color: "#d1d5db", fontSize: "0.82rem" }}>
                  WhatsApp : {WHATSAPP_DISPLAY} • Wave : {NUMERO_WAVE}
                </div>
              </div>
            </div>

            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                backgroundColor: "#ea580c",
                color: "#ffffff",
                textDecoration: "none",
                padding: "0.45rem 0.9rem",
                borderRadius: "8px",
                fontWeight: 600,
                fontSize: "0.82rem",
              }}
            >
              WhatsApp AEGCM Bureau Exécutif
            </a>
          </div>

          <div
            style={{
              textAlign: "center",
              paddingTop: "0.65rem",
              borderTop: "1px solid #374151",
              fontSize: "0.78rem",
              color: "#9ca3af",
            }}
          >
            Copyright © 2026 par AEGCM — Tous droits réservés
          </div>
        </div>
      </footer>
    </>
  );
}
