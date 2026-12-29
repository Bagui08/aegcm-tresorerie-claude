# AEGCM-TRÉSORERIE — Next.js (paiement Wave + validation par la trésorière)

Site de cotisations de l'Amicale des Étudiants du Génie Civil et Minier de l'ESETEC.
Aucune clé API ni compte Wave Business n'est nécessaire.

## Démarrage

```bash
npm install
cp .env.example .env.local     # puis choisissez ADMIN_PASSWORD (8 caractères minimum)
npm run dev                    # http://localhost:3000
```

## À configurer

1. `lib/config.js` → objet `TREASURER` : numéro Wave et numéro WhatsApp de la trésorière.
2. `.env.local` → `ADMIN_PASSWORD` : mot de passe de l'espace admin. Redémarrez le serveur après modification.

## Fonctionnement

1. L'étudiant choisit sa cotisation, remplit le formulaire et coche les mois (Janvier → Décembre).
2. Le site affiche le montant exact et le numéro Wave de la trésorière.
3. L'étudiant paie dans son application Wave puis saisit l'ID de transaction : la cotisation est
   enregistrée avec le statut « en attente » et un reçu est affiché.
4. La trésorière ouvre **/admin**, se connecte, compare avec son historique Wave et clique sur
   **Valider** ou **Rejeter**. Le reçu de l'étudiant passe automatiquement à « validé » (ou « non validé »).
5. L'admin peut chercher, filtrer, annuler une décision et exporter la liste en CSV (Excel).

## Données

Les cotisations sont enregistrées dans `data/payments.json` (créé automatiquement, ignoré par Git).
Sauvegardez ce fichier régulièrement. Ce stockage convient à un serveur classique (PC, VPS) ;
il **ne fonctionne pas sur Vercel** (système de fichiers en lecture seule) : il faudrait alors une base de données.

## Structure

- `app/page.js` : site public — `app/admin/page.js` : espace trésorière
- `components/CotisationApp.jsx` : formulaire, instructions de paiement, reçu avec statut
- `components/AdminPanel.jsx` : connexion, tableau des cotisations, validation, export CSV
- `app/api/payments` : enregistrement et statut (public) — `app/api/admin/*` : routes protégées
- `lib/config.js` (tarifs, mois, filières, trésorière), `lib/store.js` (stockage), `lib/auth.js` (session admin)
