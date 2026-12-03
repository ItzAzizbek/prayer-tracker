import { Suspense } from "react";
import Onboarding from "@/components/Onboarding";
import { Splash } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Splash />}>
      <Onboarding />
    </Suspense>
  );
}
