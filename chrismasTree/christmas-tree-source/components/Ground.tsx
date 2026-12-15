import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TREE_HEIGHT, TREE_RADIUS_BASE } from '../constants';

/**
 * 雪地 + 树下暖光光环 + 树干
 * 位于树体旋转组之外（不随树自转），为场景提供地面参照
 */
const Ground: React.FC = () => {
  const glowRef = useRef<THREE.Mesh>(null);
  // 地面高度：树底再往下留一点缝隙，容纳树干
  const groundY = -TREE_HEIGHT / 2 - 0.3;

  // 光环透明度缓慢呼吸，模拟树底灯光的动态漫射
  useFrame((state) => {
    if (glowRef.current) {
      const mat = glowRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.35 + Math.sin(state.clock.getElapsedTime() * 1.2) * 0.08;
    }
  });

  return (
    <group position={[0, groundY, 0]}>
      {/* Snow field：哑光雪地圆盘，带轻微自发光避免死黑 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[42, 64]} />
        <meshStandardMaterial
          color="#a9b8d4"
          roughness={0.9}
          metalness={0.05}
          emissive="#1a2440"
          emissiveIntensity={0.25}
          envMapIntensity={0.35}
        />
      </mesh>

      {/* Warm glow ring under the tree：加法混合的金色圆环，叠加在雪地上 */}
      <mesh ref={glowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[TREE_RADIUS_BASE * 0.4, TREE_RADIUS_BASE * 1.9, 64]} />
        <meshBasicMaterial
          color="#ffce7a"
          transparent
          opacity={0.35}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Tree trunk：上细下粗的圆柱树干，部分埋入雪面 */}
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[0.55, 0.85, 2.4, 12]} />
        <meshStandardMaterial color="#4a2f1d" roughness={0.85} metalness={0.05} />
      </mesh>
    </group>
  );
};

export default Ground;
