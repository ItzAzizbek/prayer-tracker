import { Suspense } from "react";
import Today from "@/components/Today";
import Screen from "@/components/Screen";
import { Splash } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Splash />}>
      <Screen>
        <Today />
      </Screen>
    </Suspense>
  );
}
