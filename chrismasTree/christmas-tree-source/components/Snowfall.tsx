/**
 * 飘落的雪花 —— 围绕圣诞树的圆柱形降雪区域
 * 实现：单个 Points 点云 + 每帧 CPU 更新位置；每片雪花有独立的
 * 下落速度与漂移相位，落地后回顶重生，形成循环降雪
 */
import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Snowflake {
  speed: number;       // 下落速度
  driftPhase: number;  // 侧漂相位（错开每片的摆动节奏）
  driftAmp: number;    // 侧漂幅度
}

/**
 * 飘落的雪花 —— 围绕圣诞树的圆柱形降雪区域
 */
const Snowfall: React.FC<{ count?: number }> = ({ count = 1400 }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const AREA_RADIUS = 26;  // 降雪区域半径
  const TOP = 16;          // 重生高度（顶部）
  const BOTTOM = -8.5;     // 地面高度（触底回顶）

  // 初始分布：sqrt 保证圆面内均匀，高度在区间内随机；
  // 每片的速度/相位/幅度也在此一次性生成
  const { positions, flakes } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const flakes: Snowflake[] = [];
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(Math.random()) * AREA_RADIUS;
      const angle = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = BOTTOM + Math.random() * (TOP - BOTTOM);
      positions[i * 3 + 2] = Math.sin(angle) * r;
      flakes.push({
        speed: 0.6 + Math.random() * 1.2,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 0.15 + Math.random() * 0.5,
      });
    }
    return { positions, flakes };
  }, [count]);

  // 每帧：直写位置缓冲（下落 + 正弦侧漂），触底回顶重生
  useFrame((state, delta) => {
    if (!pointsRef.current) return;
    const pos = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const t = state.clock.getElapsedTime();

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      // Fall
      arr[ix + 1] -= flakes[i].speed * delta;
      // Drift sideways（低频正弦摆动，模拟风吹）
      arr[ix] += Math.sin(t * 0.8 + flakes[i].driftPhase) * flakes[i].driftAmp * delta;
      arr[ix + 2] += Math.cos(t * 0.6 + flakes[i].driftPhase) * flakes[i].driftAmp * delta;

      // Reset to top when reaching the ground
      if (arr[ix + 1] < BOTTOM) {
        const r = Math.sqrt(Math.random()) * AREA_RADIUS;
        const angle = Math.random() * Math.PI * 2;
        arr[ix] = Math.cos(angle) * r;
        arr[ix + 1] = TOP;
        arr[ix + 2] = Math.sin(angle) * r;
      }
    }
    pos.needsUpdate = true;
  });

  return (
    // 加法混合 + 关闭深度写入，让雪花呈现发光叠加且不互相遮挡
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.14}
        color="#ffffff"
        transparent
        opacity={0.85}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

export default Snowfall;
