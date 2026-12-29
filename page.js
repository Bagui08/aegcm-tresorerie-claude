import { Suspense } from "react";
import CotisationApp from "@/components/CotisationApp";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CotisationApp />
    </Suspense>
  );
}
