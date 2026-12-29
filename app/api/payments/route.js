import { NextResponse } from "next/server";
import { CATEGORIES, FILIERES, MONTHS, isValidPhone, isValidTransactionId } from "@/lib/config";
import { createPayment } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const body = await request.json().catch(() => null);
  const { type, fullName, filiere, months, waveNumber, transactionId } = body || {};

  const category = CATEGORIES[type];
  if (!category) return NextResponse.json({ message: "Type de cotisation invalide." }, { status: 400 });
  if (typeof fullName !== "string" || fullName.trim().length < 3 || fullName.length > 100) {
    return NextResponse.json({ message: "Nom et prénom invalides." }, { status: 400 });
  }
  if (!FILIERES.includes(filiere)) return NextResponse.json({ message: "Filière invalide." }, { status: 400 });
  if (!isValidPhone(waveNumber)) return NextResponse.json({ message: "Numéro Wave invalide." }, { status: 400 });
  if (!isValidTransactionId(transactionId)) {
    return NextResponse.json({ message: "ID de transaction invalide (6 caractères minimum)." }, { status: 400 });
  }
  if (
    !Array.isArray(months) ||
    months.length === 0 ||
    new Set(months).size !== months.length ||
    !months.every((m) => MONTHS.includes(m))
  ) {
    return NextResponse.json({ message: "Veuillez sélectionner au moins un mois valide." }, { status: 400 });
  }

  try {
    const payment = await createPayment({
      type,
      categoryLabel: category.label,
      fullName: fullName.trim(),
      filiere,
      months: MONTHS.filter((m) => months.includes(m)),
      waveNumber: String(waveNumber).trim(),
      transactionId: String(transactionId).trim(),
      total: months.length * category.unitAmount,
      waveTotal: months.length * category.waveAmount 
    });
    return NextResponse.json({ reference: payment.reference, status: payment.status, createdAt: payment.createdAt, total: payment.total });
  } catch (error) {
    if (error.code === "DUPLICATE") return NextResponse.json({ message: error.message }, { status: 409 });
    console.error("Erreur POST /api/payments :", error);
    return NextResponse.json({ message: "Erreur interne du serveur." }, { status: 500 });
  }
}
