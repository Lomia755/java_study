/**
 * 星光粒子树体 + 树顶星
 * 用 InstancedMesh 渲染数千个发光粒子，预计算三套目标位置
 * （树形/随机云团/爆炸向量），每帧按「模式 + 手势 + 音乐节拍」
 * 平滑插值到目标位置，实现树体汇聚/飘散/绽放效果
 */
import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AppMode, AudioData, Gesture, HandData } from '../types';
import { TREE_HEIGHT, TREE_RADIUS_BASE, PARTICLE_SIZE, COLOR_PALETTE } from '../constants';

interface Props {
  mode: AppMode;
  audioData: AudioData;
  handData?: HandData;
  count: number;
  color1: string;
  color2: string;
}

/** 五角星几何体：10 个顶点交替取外/内半径，挤出成立体星 */
const createStarGeometry = () => {
  const shape = new THREE.Shape();
  const outerR = 0.62;
  const innerR = 0.26;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
};

const ParticleTree: React.FC<Props> = ({ mode, audioData, handData, count, color1, color2 }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const starRef = useRef<THREE.Mesh>(null);
  const starGeo = useMemo(() => createStarGeometry(), []);

  // Create dummy object for calculations
  // 复用同一个 Object3D 计算每帧的变换矩阵，避免频繁新建对象
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Calculate target positions for both states
  // 预计算全部粒子的静态数据（仅随 count/颜色变化重建）：
  // - tree：均匀填充圆锥体积（sqrt 保证径向均匀）
  // - random：立方云团（FLOAT 模式目标）
  // - explosion：归一化的随机爆炸方向
  // - colors：按 62%金/18%红/12%白/8%冰蓝 概率混色
  // - twinklePhase/Speed：每颗粒子独立闪烁的相位与频率
  const positions = useMemo(() => {
    const tree = new Float32Array(count * 3);
    const random = new Float32Array(count * 3);
    const explosion = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const twinklePhase = new Float32Array(count);
    const twinkleSpeed = new Float32Array(count);

    const baseColor = new THREE.Color(color1);
    const secColor = new THREE.Color(color2);
    const iceColor = new THREE.Color(COLOR_PALETTE.ice);
    const accentColor = new THREE.Color(COLOR_PALETTE.accent);

    for (let i = 0; i < count; i++) {
      // TREE FORM: Volumetric cone with layered branch feel
      const h = (Math.random() * TREE_HEIGHT) - (TREE_HEIGHT / 2);
      const ratio = (h + (TREE_HEIGHT / 2)) / TREE_HEIGHT;
      const maxR = (1 - ratio) * TREE_RADIUS_BASE;
      const r = maxR * Math.sqrt(Math.random());
      const angle = Math.random() * Math.PI * 2;

      tree[i * 3] = Math.cos(angle) * r;
      tree[i * 3 + 1] = h;
      tree[i * 3 + 2] = Math.sin(angle) * r;

      // RANDOM FORM: Cube Cloud
      random[i * 3] = (Math.random() - 0.5) * 25;
      random[i * 3 + 1] = (Math.random() - 0.5) * 20;
      random[i * 3 + 2] = (Math.random() - 0.5) * 20;

      // EXPLOSION VECTORS
      const ex = (Math.random() - 0.5) * 2;
      const ey = (Math.random() - 0.5) * 2;
      const ez = (Math.random() - 0.5) * 2;
      const len = Math.sqrt(ex * ex + ey * ey + ez * ez);
      explosion[i * 3] = ex / len;
      explosion[i * 3 + 1] = ey / len;
      explosion[i * 3 + 2] = ez / len;

      // Color Mixing: 62% gold, 18% red, 12% accent white, 8% ice blue
      const pick = Math.random();
      const mixedColor =
        pick < 0.62 ? baseColor.clone() :
        pick < 0.80 ? secColor.clone() :
        pick < 0.92 ? accentColor.clone() :
        iceColor.clone();

      colors[i * 3] = mixedColor.r;
      colors[i * 3 + 1] = mixedColor.g;
      colors[i * 3 + 2] = mixedColor.b;

      twinklePhase[i] = Math.random() * Math.PI * 2;
      twinkleSpeed[i] = 0.6 + Math.random() * 2.4;
    }

    return { tree, random, explosion, colors, twinklePhase, twinkleSpeed };
  }, [count, color1, color2]);

  // Store current positions to interpolate manually
  // 手动维护当前坐标（而非直接赋值），才能做逐帧平滑过渡（lerp）
  const currentPositions = useRef(new Float32Array(positions.tree));

  // 粒子数/分布重建时，重置当前坐标到树形目标，避免从旧坐标长距离迁移
  useLayoutEffect(() => {
    currentPositions.current = new Float32Array(positions.tree);
  }, [count, positions]);

  // 将预计算好的每实例颜色写入 InstancedMesh
  useLayoutEffect(() => {
    if (meshRef.current) {
      for (let i = 0; i < count; i++) {
        meshRef.current.setColorAt(i, new THREE.Color(positions.colors[i * 3], positions.colors[i * 3 + 1], positions.colors[i * 3 + 2]));
      }
      meshRef.current.instanceColor!.needsUpdate = true;
    }
  }, [positions, count]);

  // 每帧动画核心：逐粒子计算目标→插值移动→写入矩阵
  useFrame((state, delta) => {
    if (!meshRef.current) return;

    const t = state.clock.getElapsedTime();
    // beat：0~1 的音乐能量（低频平均频谱），所有律动的驱动源
    const beat = audioData.averageFrequency / 255;

    // Warm pulsing star light (no hue cycling — stays golden)
    // 顶星光晕：基础亮度 + 音乐能量推拉 + 缓慢呼吸
    if (lightRef.current) {
      lightRef.current.intensity = 3 + beat * 12 + Math.sin(t * 2) * 0.8;
    }

    // Gentle star spin + breathing
    // 顶星自转 + 缩放呼吸（音乐越强放得越大）
    if (starRef.current) {
      starRef.current.rotation.y += delta * 0.8;
      const s = 1 + Math.sin(t * 2.4) * 0.08 + beat * 0.25;
      starRef.current.scale.setScalar(s);
    }

    // 捏合/张开手势 → 粒子沿预计算的爆炸方向散射（「绽放」）
    const isShattering = handData?.gesture === Gesture.OPEN || handData?.gesture === Gesture.PINCH;
    const diffusionCoef = 10;

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const iy = i * 3 + 1;
      const iz = i * 3 + 2;

      // 基础目标：按当前模式选树形或随机云团坐标
      let targetX = mode === AppMode.TREE ? positions.tree[ix] : positions.random[ix];
      let targetY = mode === AppMode.TREE ? positions.tree[iy] : positions.random[iy];
      let targetZ = mode === AppMode.TREE ? positions.tree[iz] : positions.random[iz];

      // 绽放时：目标点叠加爆炸偏移，音乐能量越大炸得越远
      if (isShattering) {
        const explosionScale = 1.0 + beat * 0.5;
        targetX += positions.explosion[ix] * diffusionCoef * explosionScale;
        targetY += positions.explosion[iy] * diffusionCoef * explosionScale;
        targetZ += positions.explosion[iz] * diffusionCoef * explosionScale;
      }

      // 指数式趋近目标（lerp）：绽放时移动速度加快，过渡更跟手
      const speed = isShattering ? 4 * delta : 2 * delta;

      currentPositions.current[ix] += (targetX - currentPositions.current[ix]) * speed;
      currentPositions.current[iy] += (targetY - currentPositions.current[iy]) * speed;
      currentPositions.current[iz] += (targetZ - currentPositions.current[iz]) * speed;

      dummy.position.set(
        currentPositions.current[ix],
        currentPositions.current[iy],
        currentPositions.current[iz]
      );

      // FLOAT 模式静息时叠加微幅漂移，营造「漂浮星云」感
      if (mode === AppMode.FLOAT && !isShattering) {
        dummy.position.y += Math.sin(t + i) * 0.02;
        dummy.position.x += Math.cos(t * 0.5 + i) * 0.02;
      }

      // Per-particle twinkle: each light breathes on its own rhythm, music makes them dance
      // 每颗粒子按自己的相位/频率呼吸缩放；树形模式下每第 10 颗
      // 响应节拍强烈跳动，让音乐「跳」在树尖上
      const tw = 0.72 + 0.28 * Math.sin(t * positions.twinkleSpeed[i] + positions.twinklePhase[i]);
      const beatBoost = mode === AppMode.TREE && i % 10 === 0 ? 1 + beat * 2.2 : 1 + beat * 0.6;
      const particleScale = PARTICLE_SIZE * tw * beatBoost;
      dummy.scale.set(particleScale, particleScale, particleScale);

      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {/* Golden star light + star mesh at the top */}
      {/* 树顶：金色点光源 + 立体五角星（toneMapped=false 保留高亮供 Bloom 拾取） */}
      <pointLight ref={lightRef} position={[0, TREE_HEIGHT / 2 + 1.2, 0]} distance={26} decay={2} color="#ffd98a" />
      <mesh ref={starRef} position={[0, TREE_HEIGHT / 2 + 0.7, 0]} geometry={starGeo}>
        <meshStandardMaterial
          color="#ffce7a"
          emissive="#ffb84d"
          emissiveIntensity={1.7}
          metalness={0.9}
          roughness={0.15}
          toneMapped={false}
        />
      </mesh>

      {/* 粒子主体：key={count} 使数量变化时重建 InstancedMesh */}
      <instancedMesh key={count} ref={meshRef} args={[undefined, undefined, count]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial
          toneMapped={false}
          emissive={color1}
          emissiveIntensity={1.3}
          color={color1}
          transparent
          opacity={0.9}
        />
      </instancedMesh>
    </group>
  );
};

export default ParticleTree;
