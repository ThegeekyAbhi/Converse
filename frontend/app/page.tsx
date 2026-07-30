import { MeshBackground } from "@/components/mesh-background";
import { VoiceDock } from "@/components/voice-dock";

export default function Home() {
  return (
    <main className="relative flex min-h-full flex-1 flex-col items-center justify-center overflow-hidden px-4">
      <MeshBackground />

      <div className="mb-12 text-center">
        <p className="font-serif text-sm font-medium tracking-[0.22em] text-zinc-700/75 uppercase">
          Converse
        </p>
      </div>

      <VoiceDock />
    </main>
  );
}
