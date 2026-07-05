/**
 * Renders the segment list. Re-renders only when segments are
 * added/removed (segmentsVersion), never per-frame.
 */
import { useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import { Engine } from "./engine";
import { PlatformSegment } from "./Platform";

export function World({ engineRef }: { engineRef: MutableRefObject<Engine | null> }) {
  const [version, setVersion] = useState(0);

  useFrame(() => {
    const engine = engineRef.current;
    if (engine && engine.segmentsVersion !== version) {
      setVersion(engine.segmentsVersion);
    }
  });

  const engine = engineRef.current;
  if (!engine) return null;
  return (
    <group>
      {engine.segments.map((seg) => (
        <PlatformSegment key={seg.id} seg={seg} engine={engine} />
      ))}
    </group>
  );
}
