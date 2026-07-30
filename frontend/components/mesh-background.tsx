"use client";

import { MeshGradient } from "@paper-design/shaders-react";

export function MeshBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <MeshGradient
        colors={["#c9d8ff", "#ddd0ff", "#f3d0e6", "#e8f4ff", "#ffffff"]}
        distortion={0.9}
        swirl={0.45}
        speed={0.12}
        style={{ width: "100%", height: "100%" }}
      />
      <div className="absolute inset-0 bg-white/20" />
    </div>
  );
}
