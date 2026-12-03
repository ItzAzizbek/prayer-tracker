import { Suspense } from "react";
import Missed from "@/components/Missed";
import Screen from "@/components/Screen";
import { Splash } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Splash />}>
      <Screen>
        <Missed />
      </Screen>
    </Suspense>
  );
}
