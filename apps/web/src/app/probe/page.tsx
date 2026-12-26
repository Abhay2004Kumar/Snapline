import { GameLoader } from "@/components/game/GameLoader";

export const metadata = { title: "Physics study · After You", robots: { index: false } };

export default function ProbePage() {
  return <GameLoader probe />;
}
