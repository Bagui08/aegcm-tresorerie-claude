// Configuration partagée du formulaire de cotisation.

// ⚠️ À MODIFIER : coordonnées de la trésorière qui reçoit les paiements Wave.
export const TREASURER = {
  name: "la trésorière AEGCM",
  waveNumber: "01 51 03 89 20",     // numéro Wave affiché aux étudiants (format libre)
  whatsapp: "2250151038920"         // même numéro au format international, sans + ni espaces (225 = Côte d'Ivoire)
};

export const CATEGORIES = {
  etudiant: { label: "Étudiant (200F)", formTitle: "Cotisations Étudiants", unitAmount: 200, waveAmount: 206 },
  bureau: { label: "Membre du Bureau (1000F)", formTitle: "Cotisations Membre du Bureau", unitAmount: 1000, waveAmount: 1010 }
};

export const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

export const FILIERES = [
  "LICENCE GBAT 1", "LICENCE GBAT 2", "LICENCE GBAT 3",
  "LICENCE GTP 1", "LICENCE GTP 2", "LICENCE GTP 3",
  "LICENCE GGT 1", "LICENCE GGT 2", "LICENCE GGT 3",
  "MASTER MGP 1", "MASTER MGP 2", "MASTER MGP 3",
  "BTS 1 GBAT", "BTS 2 GBAT",
  "BTS 1 GTP", "BTS 2 GTP",
  "BTS 1 GGT", "BTS 2 GGT"
];

// Numéro ivoirien : 10 chiffres, avec ou sans +225
export function isValidPhone(value) {
  const digits = String(value || "").replace(/[\s.-]/g, "");
  return /^(\+?225)?\d{10}$/.test(digits);
}

// ID de transaction Wave (lettres, chiffres, _ et -), tel qu'affiché dans l'historique Wave
export function isValidTransactionId(value) {
  return /^[A-Za-z0-9_-]{6,40}$/.test(String(value || "").trim());
}
