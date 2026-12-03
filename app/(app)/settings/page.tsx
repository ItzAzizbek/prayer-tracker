import { Suspense } from "react";
import Settings from "@/components/Settings";
import Screen from "@/components/Screen";
import { Splash } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Splash />}>
      <Screen>
        <Settings />
      </Screen>
    </Suspense>
  );
}
