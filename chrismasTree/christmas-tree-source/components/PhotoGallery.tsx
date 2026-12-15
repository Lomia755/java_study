/**
 * 回忆相册：将照片以画框形式环绕树体布置
 * 交互：每帧用射线探测手部光标对应照片，捏合（PINCH）时把照片
 * 抓到镜头前放大展示，松开后 lerp 回位；照片在父级旋转组内，
 * 抓取时需要做世界↔本地坐标/四元数换算
 */
import React, { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Image } from '@react-three/drei';
import * as THREE from 'three';
import { Gesture, HandData } from '../types';

interface Props {
  handData: HandData;
  setHovered: (hovered: boolean) => void;
  images: string[];
}

const PhotoGallery: React.FC<Props> = ({ handData, setHovered, images }) => {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  
  // Create fixed random positions for photos, cached by URL so that
  // adding/removing photos never reshuffles the remaining ones
  // 位置缓存（按 URL）：新增/删除照片不会重排已有照片，避免视觉抖动
  const positionsCache = useRef<Map<string, { initialPos: THREE.Vector3; rotation: THREE.Euler }>>(new Map());

  // 未缓存的照片按圆周均匀分布（半径 8，略大于树冠），面朝圆心
  const photoConfig = useMemo(() => {
    return images.map((url, i) => {
      const cached = positionsCache.current.get(url);
      if (cached) return { url, ...cached };
      const angle = (i / images.length) * Math.PI * 2;
      const radius = 8;
      // Position them slightly outside the tree radius
      const entry = {
        initialPos: new THREE.Vector3(Math.sin(angle) * radius, (Math.random() - 0.5) * 8, Math.cos(angle) * radius),
        rotation: new THREE.Euler(0, angle + Math.PI, 0)
      };
      positionsCache.current.set(url, entry);
      return { url, ...entry };
    });
  }, [images]);

  // 当前被「抓取」的照片索引（-1 表示无）；ref 避免每帧 setState
  const activePhotoIndex = useRef<number>(-1);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    
    // Raycasting logic using hand coordinates
    // 每帧射线拾取：把手部/鼠标屏幕坐标发射到场景，检测是否悬停在照片上
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2((handData.x * 2) - 1, -(handData.y * 2) + 1);
    
    raycaster.setFromCamera(pointer, camera);
    
    const photos = groupRef.current.children.filter(c => c.name === "photo_container");
    const intersects = raycaster.intersectObjects(photos, true);

    if (intersects.length > 0) {
       setHovered(true);
       
       // 悬停 + 捏合 → 锁定该照片为「抓取」状态（一次性，避免重复触发）
       if (handData.gesture === Gesture.PINCH && activePhotoIndex.current === -1) {
           const parentGroup = intersects[0].object.parent;
           if (parentGroup) {
               const idx = parseInt(parentGroup.userData.index);
               if (!isNaN(idx)) {
                   activePhotoIndex.current = idx;
               }
           }
       }
    } else {
        setHovered(false);
    }

    // 捏合松开即释放照片，回到原位置
    if (handData.gesture !== Gesture.PINCH) {
        activePhotoIndex.current = -1;
    }

    // Animate each photo
    // 逐张动画：被抓的飞向镜头前并放大，未抓的在原地漂浮
    groupRef.current.children.forEach((child, i) => {
        if (child.name !== "photo_container") return;
        
        // Safety check if config changed faster than children unmount
        const config = photoConfig[i];
        if (!config) return;

        const isGrabbed = i === activePhotoIndex.current;
        
        let targetPos = config.initialPos.clone();
        let targetRot = config.rotation.clone();
        let targetScale = 1;

        if (isGrabbed && groupRef.current) {
            // CRITICAL: We need to calculate the Local Position that corresponds to 
            // the World Position in front of the camera, because the parent group (Tree) is rotating.
            // 关键：照片所在的父组在持续自转，必须先算「镜头前」的世界坐标，
            // 再换算回组内本地坐标，否则照片会跟着组转走
            
            // 1. Get Target World Position
            const forward = new THREE.Vector3(0, 0, -5); 
            forward.applyQuaternion(camera.quaternion);
            const worldTargetPos = camera.position.clone().add(forward);
            
            // 2. Convert World Position -> Local Position inside the rotating group
            targetPos = groupRef.current.worldToLocal(worldTargetPos.clone());
            
            // 3. Look At Logic
            // The object is inside a rotating group, so simple lookAt(camera) works 
            // but we need to update it every frame as the parent rotates.
            // A simpler trick for rotation is to assume billboard behavior or strict lookAt
            // when grabbed.
            // 朝向计算：用 dummy 物体在世界上 lookAt 相机，再把世界旋转
            // 换算成旋转组内的本地旋转，照片始终正面朝向镜头
            
            // We use a dummy object to compute the local rotation needed to face the camera
            // considering the parent's world rotation.
            const dummy = new THREE.Object3D();
            // Position dummy at the child's world position (if it were at targetPos)
            const projectedWorldPos = groupRef.current.localToWorld(targetPos.clone());
            dummy.position.copy(projectedWorldPos);
            dummy.lookAt(camera.position);
            
            // Now we need to convert this World Rotation to Local Rotation
            // child.quaternion = parent.worldQuaternion.inverse() * dummy.worldQuaternion
            const parentWorldQuat = new THREE.Quaternion();
            groupRef.current.getWorldQuaternion(parentWorldQuat);
            
            const relativeQuat = parentWorldQuat.clone().invert().multiply(dummy.quaternion);
            const targetEuler = new THREE.Euler().setFromQuaternion(relativeQuat);
            
            targetRot = targetEuler;
            targetScale = 2.5; 
        } else {
            // Idle float：未被抓取时只在原地轻微上下漂浮
            targetPos.y += Math.sin(state.clock.elapsedTime + i) * 0.01;
        }

        // Smooth transition：位置平滑过渡，避免跳变
        child.position.lerp(targetPos, delta * 5);
        
        // Handle rotation lerp (Euler is tricky for full rotations, but sufficient here)
        // Check for 2PI jumps to prevent spinning wrong way
        // 欧拉角插值防绕远：角度差超过 π 时先补齐 2π，防止反向旋转
        if (Math.abs(child.rotation.y - targetRot.y) > Math.PI) {
            if (targetRot.y > child.rotation.y) child.rotation.y += Math.PI * 2;
            else child.rotation.y -= Math.PI * 2;
        }

        child.rotation.x = THREE.MathUtils.lerp(child.rotation.x, targetRot.x, delta * 5);
        child.rotation.y = THREE.MathUtils.lerp(child.rotation.y, targetRot.y, delta * 5);
        child.rotation.z = THREE.MathUtils.lerp(child.rotation.z, targetRot.z, delta * 5);
        
        const currentScale = child.scale.x;
        const newScale = THREE.MathUtils.lerp(currentScale, targetScale, delta * 5);
        child.scale.set(newScale, newScale, newScale);
    });

  });

  return (
    <group ref={groupRef}>
      {photoConfig.map((config, i) => (
        <group 
            key={config.url} 
            name="photo_container" 
            position={config.initialPos} 
            rotation={config.rotation}
            userData={{ index: i }}
        >
            <Image 
                url={config.url} 
                transparent 
                opacity={0.9} 
                side={THREE.DoubleSide}
            />
            {/* Hollow Golden Picture Frame (Constructed of 4 sides) */}
            {/* 金色镂空画框：四根金属条拼成，双面可见 */}
            <group>
                {/* Top Bar */}
                <mesh position={[0, 0.55, 0]}>
                    <boxGeometry args={[1.2, 0.1, 0.05]} />
                    <meshStandardMaterial 
                        color="#FFD700" 
                        metalness={1.0}
                        roughness={0.2}
                        envMapIntensity={2.0}
                    />
                </mesh>
                {/* Bottom Bar */}
                <mesh position={[0, -0.55, 0]}>
                    <boxGeometry args={[1.2, 0.1, 0.05]} />
                    <meshStandardMaterial 
                        color="#FFD700" 
                        metalness={1.0}
                        roughness={0.2}
                        envMapIntensity={2.0}
                    />
                </mesh>
                {/* Left Bar */}
                <mesh position={[-0.55, 0, 0]}>
                    <boxGeometry args={[0.1, 1.0, 0.05]} />
                    <meshStandardMaterial 
                        color="#FFD700" 
                        metalness={1.0}
                        roughness={0.2}
                        envMapIntensity={2.0}
                    />
                </mesh>
                {/* Right Bar */}
                <mesh position={[0.55, 0, 0]}>
                    <boxGeometry args={[0.1, 1.0, 0.05]} />
                    <meshStandardMaterial 
                        color="#FFD700" 
                        metalness={1.0}
                        roughness={0.2}
                        envMapIntensity={2.0}
                    />
                </mesh>
            </group>
        </group>
      ))}
    </group>
  );
};

export default PhotoGallery;