import { Suspense } from "react";
import Days from "@/components/Days";
import Screen from "@/components/Screen";
import { Splash } from "@/components/ui";

export default function Page() {
  return (
    <Suspense fallback={<Splash />}>
      <Screen>
        <Days />
      </Screen>
    </Suspense>
  );
}
