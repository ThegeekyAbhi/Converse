import { MeshBackground } from "@/components/mesh-background";
import { VoiceStage } from "@/components/voice-stage";

export default function Home() {
  return (
    <main className="relative flex min-h-full flex-1 flex-col overflow-hidden">
      <MeshBackground />
      <VoiceStage />
    </main>
  );
}
