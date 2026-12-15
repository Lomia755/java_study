/**
 * 礼物盒与彩球装饰
 * 与 ParticleTree 同构：预计算树形/随机/爆炸三套位置，
 * 用两个 InstancedMesh（方块=礼盒、球体=彩球）逐帧插值，
 * 同样响应模式切换、手势绽放与音乐节拍缩放
 */
import React, { useLayoutEffect, useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TREE_HEIGHT, TREE_RADIUS_BASE } from '../constants';
import { AppMode, AudioData, Gesture, HandData } from '../types';

interface Props {
  mode: AppMode;
  audioData: AudioData;
  handData: HandData;
  boxCount: number;
  bellCount: number;
  boxColor1: string;
  boxColor2: string;
  bellColor: string;
}

const Ornaments: React.FC<Props> = ({ mode, audioData, handData, boxCount, bellCount, boxColor1, boxColor2, bellColor }) => {
  const boxMeshRef = useRef<THREE.InstancedMesh>(null);      // 礼盒（立方体实例）
  const sphereMeshRef = useRef<THREE.InstancedMesh>(null);    // 彩球（球体实例）
  const dummy = useMemo(() => new THREE.Object3D(), []);      // 矩阵计算复用对象

  // Pre-calculate positions and vectors for Boxes
  // 礼盒静态数据：圆锥内树形位置（半径 60%~120% 散布）、漂浮位、爆炸方向、
  // 双色 50/50 分配（type）、随机尺寸与初始旋转
  const boxes = useMemo(() => {
    return Array.from({ length: boxCount }).map(() => {
        // Tree Position
        const h = (Math.random() * TREE_HEIGHT) - (TREE_HEIGHT / 2);
        const ratio = (h + (TREE_HEIGHT / 2)) / TREE_HEIGHT;
        const radiusAtHeight = (1 - ratio) * TREE_RADIUS_BASE;
        const r = radiusAtHeight * (0.6 + Math.random() * 0.6); // Slightly more scatter
        const angle = Math.random() * Math.PI * 2;
        
        const treePos = new THREE.Vector3(Math.cos(angle) * r, h, Math.sin(angle) * r);
        
        // Random (Float) Position
        const randomPos = new THREE.Vector3(
            (Math.random() - 0.5) * 25,
            (Math.random() - 0.5) * 20,
            (Math.random() - 0.5) * 20
        );

        // Explosion Vector
        const explosionDir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();

        // 50/50 split for box colors, actual color applied in layout effect
        const type = Math.random() > 0.5 ? 1 : 2;
        const scale = 0.2 + Math.random() * 0.3;
        
        return { 
            treePos, 
            randomPos, 
            explosionDir, 
            currentPos: treePos.clone(), 
            type, 
            baseScale: scale,
            rotation: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
        };
    });
  }, [boxCount]);

  // Pre-calculate positions and vectors for Spheres (Bells)
  // 彩球静态数据：布局规则与礼盒一致，额外预置当前坐标用于 lerp 过渡
  const spheres = useMemo(() => {
    return Array.from({ length: bellCount }).map(() => {
        // Tree Position
        const h = (Math.random() * TREE_HEIGHT) - (TREE_HEIGHT / 2);
        const ratio = (h + (TREE_HEIGHT / 2)) / TREE_HEIGHT;
        const radiusAtHeight = (1 - ratio) * TREE_RADIUS_BASE;
        const r = radiusAtHeight * (0.6 + Math.random() * 0.6);
        const angle = Math.random() * Math.PI * 2;

        const treePos = new THREE.Vector3(Math.cos(angle) * r, h, Math.sin(angle) * r);

        // Random Position
        const randomPos = new THREE.Vector3(
            (Math.random() - 0.5) * 25,
            (Math.random() - 0.5) * 20,
            (Math.random() - 0.5) * 20
        );

        // Explosion Vector
        const explosionDir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();

        const scale = 0.2 + Math.random() * 0.2;

        return { 
            treePos, 
            randomPos, 
            explosionDir, 
            currentPos: treePos.clone(), 
            baseScale: scale,
            rotation: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
        };
    });
  }, [bellCount]);

  // Initialize Colors
  // 把颜色写入实例属性（礼盒双色按 type 分配，彩球统一色）
  useLayoutEffect(() => {
    if (boxMeshRef.current) {
        boxes.forEach((data, i) => {
            const c = data.type === 1 ? boxColor1 : boxColor2;
            boxMeshRef.current!.setColorAt(i, new THREE.Color(c));
        });
        boxMeshRef.current.instanceColor!.needsUpdate = true;
    }
  }, [boxes, boxColor1, boxColor2]);

  useLayoutEffect(() => {
    if (sphereMeshRef.current) {
        spheres.forEach((data, i) => {
            sphereMeshRef.current!.setColorAt(i, new THREE.Color(bellColor));
        });
        sphereMeshRef.current.instanceColor!.needsUpdate = true;
    }
  }, [spheres, bellColor]);

  // 每帧：逐实例计算目标位置（模式/绽放叠加）→ lerp 趋近 → 写入矩阵
  useFrame((state, delta) => {
    const beat = audioData.averageFrequency / 255;
    // UPDATE: Shatter on OPEN or PINCH
    // 与 ParticleTree 相同的绽放判定，保证树体与装饰同步散开
    const isShattering = handData.gesture === Gesture.OPEN || handData.gesture === Gesture.PINCH;
    const diffusionCoef = 10;
    const speed = isShattering ? 4 * delta : 2 * delta;
    const time = state.clock.getElapsedTime();

    // Update Boxes：位置 lerp + 缓慢自转 + 节拍缩放
    if (boxMeshRef.current) {
        boxes.forEach((data, i) => {
            let targetX, targetY, targetZ;

            if (mode === AppMode.TREE) {
                targetX = data.treePos.x;
                targetY = data.treePos.y;
                targetZ = data.treePos.z;
            } else {
                targetX = data.randomPos.x;
                targetY = data.randomPos.y;
                targetZ = data.randomPos.z;
            }

            if (isShattering) {
                const explosionScale = 1.0 + (beat * 0.5);
                targetX += data.explosionDir.x * diffusionCoef * explosionScale;
                targetY += data.explosionDir.y * diffusionCoef * explosionScale;
                targetZ += data.explosionDir.z * diffusionCoef * explosionScale;
            }

            // Lerp Position
            data.currentPos.x += (targetX - data.currentPos.x) * speed;
            data.currentPos.y += (targetY - data.currentPos.y) * speed;
            data.currentPos.z += (targetZ - data.currentPos.z) * speed;

            dummy.position.copy(data.currentPos);
            
            // Apply slight rotation for liveliness
            dummy.rotation.set(
                data.rotation.x + time * 0.2, 
                data.rotation.y + time * 0.2, 
                data.rotation.z
            );

            // Scale with Beat
            const s = data.baseScale * (1 + beat * 0.5);
            dummy.scale.set(s, s, s);

            dummy.updateMatrix();
            boxMeshRef.current!.setMatrixAt(i, dummy.matrix);
        });
        boxMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update Spheres：同上，但仅绕 Y 轴自转（球体无可见朝向差异）
    if (sphereMeshRef.current) {
        spheres.forEach((data, i) => {
             let targetX, targetY, targetZ;

            if (mode === AppMode.TREE) {
                targetX = data.treePos.x;
                targetY = data.treePos.y;
                targetZ = data.treePos.z;
            } else {
                targetX = data.randomPos.x;
                targetY = data.randomPos.y;
                targetZ = data.randomPos.z;
            }

            if (isShattering) {
                const explosionScale = 1.0 + (beat * 0.5);
                targetX += data.explosionDir.x * diffusionCoef * explosionScale;
                targetY += data.explosionDir.y * diffusionCoef * explosionScale;
                targetZ += data.explosionDir.z * diffusionCoef * explosionScale;
            }

            // Lerp Position
            data.currentPos.x += (targetX - data.currentPos.x) * speed;
            data.currentPos.y += (targetY - data.currentPos.y) * speed;
            data.currentPos.z += (targetZ - data.currentPos.z) * speed;

            dummy.position.copy(data.currentPos);
             // Apply slight rotation
             dummy.rotation.set(
                data.rotation.x, 
                data.rotation.y + time * 0.5, 
                data.rotation.z
            );
            
            // Scale with Beat
            const s = data.baseScale * (1 + beat * 0.5);
            dummy.scale.set(s, s, s);

            dummy.updateMatrix();
            sphereMeshRef.current!.setMatrixAt(i, dummy.matrix);
        });
        sphereMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
        {/* Gift Boxes：金属质感方块，key 随数量重建实例缓冲 */}
        <instancedMesh key={`boxes-${boxCount}`} ref={boxMeshRef} args={[undefined, undefined, boxCount]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial 
                metalness={0.6} 
                roughness={0.2} 
                envMapIntensity={1.5}
            />
        </instancedMesh>

        {/* Bells (Spheres)：全金属反射的金色小球 */}
        <instancedMesh key={`spheres-${bellCount}`} ref={sphereMeshRef} args={[undefined, undefined, bellCount]}>
            <sphereGeometry args={[0.6, 16, 16]} />
            <meshStandardMaterial 
                color={bellColor}
                metalness={1.0} 
                roughness={0.1} 
                envMapIntensity={2}
            />
        </instancedMesh>
    </group>
  );
};

export default Ornaments;