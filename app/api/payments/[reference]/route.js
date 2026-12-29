import { NextResponse } from "next/server";
import { findPayment } from "@/lib/store";

export const dynamic = "force-dynamic";

// GET /api/payments/:reference — l'étudiant consulte uniquement le statut de sa cotisation
export async function GET(_request, { params }) {
  const { reference } = await params;
  const payment = await findPayment(reference);
  if (!payment) return NextResponse.json({ message: "Cotisation introuvable." }, { status: 404 });
  return NextResponse.json({ status: payment.status });
}
