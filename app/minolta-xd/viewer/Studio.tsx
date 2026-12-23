"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import { useDarkTheme } from "../../components/ThemeToggle";
import { studioLight } from "./materials.ts";

// The same colours as --desk in Viewer.module.css.
const DESK = { light: "#cfc6b7", dark: "#564c44" };

/** Canvas settings both sections share. */
export const STUDIO = {
  shadows: "percentage" as const,
  dpr: [1, 2] as [number, number],
  camera: { fov: 34, near: 1, far: 1400 },
  gl: { toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.05 },
};

function lightScene(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
  const environment = studioLight(gl);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.15;
  return () => {
    scene.environment = null;
    environment.dispose();
  };
}

/** The light, the reflections and the desk that catches the shadows. */
export function Studio({ desk = -0.42 }: { desk?: number }) {
  const { gl, scene } = useThree();
  const dark = useDarkTheme();
  useEffect(() => lightScene(gl, scene), [gl, scene]);

  return (
    <>
      <color attach="background" args={[dark ? DESK.dark : DESK.light]} />
      <directionalLight
        position={[-22, 55, 26]} intensity={1.7} color="#fff7ec" castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-46} shadow-camera-right={46} shadow-camera-top={42} shadow-camera-bottom={-42} shadow-camera-far={130} shadow-radius={5}
      />
      {/* A weak lamp behind, so the inside can be seen with the back open. */}
      <directionalLight position={[8, 22, -40]} intensity={0.9} color="#f4f6ff" />
      {/* Only the shadow shows, so the desk has no edge to see from low down. */}
      <mesh rotation-x={-Math.PI / 2} position-y={desk} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <shadowMaterial opacity={dark ? 0.45 : 0.3} />
      </mesh>
    </>
  );
}
