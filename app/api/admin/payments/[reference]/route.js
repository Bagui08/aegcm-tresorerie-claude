import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { updatePaymentStatus } from "@/lib/store";

export const dynamic = "force-dynamic";

const ALLOWED = ["pending", "validated", "rejected"];

// PATCH /api/admin/payments/:reference — valide, rejette ou remet en attente une cotisation
export async function PATCH(request, { params }) {
  if (!(await isAdmin())) return NextResponse.json({ message: "Non autorisé." }, { status: 401 });

  const { reference } = await params;
  const body = await request.json().catch(() => null);
  if (!ALLOWED.includes(body?.status)) {
    return NextResponse.json({ message: "Statut invalide." }, { status: 400 });
  }

  const payment = await updatePaymentStatus(reference, body.status);
  if (!payment) return NextResponse.json({ message: "Cotisation introuvable." }, { status: 404 });
  return NextResponse.json({ payment });
}
