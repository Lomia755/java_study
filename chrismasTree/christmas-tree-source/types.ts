/**
 * 全局类型定义
 * 包含：Three.js 原生元素的 JSX 声明、应用模式、手势枚举、
 * 手部/音频/照片/场景配置等跨组件共享的数据结构
 */

// Three.js 原生元素（ambientLight、mesh 等）在 @react-three/fiber 中
// 以小写标签使用，这里补充 JSX 类型声明以便 TSX 识别
declare global {
  namespace JSX {
    interface IntrinsicElements {
      ambientLight: any;
      color: any;
      fog: any;
      group: any;
      instancedMesh: any;
      mesh: any;
      meshBasicMaterial: any;
      meshStandardMaterial: any;
      octahedronGeometry: any;
      planeGeometry: any;
      pointLight: any;
      ringGeometry: any;
      sphereGeometry: any;
      boxGeometry: any;
      cylinderGeometry: any;
      [elemName: string]: any;
    }
  }
}

/** 展示模式：TREE=圣诞树形态，FLOAT=星光漂浮（随机云团）形态 */
export enum AppMode {
  TREE = 'TREE',
  FLOAT = 'FLOAT'
}

/**
 * 手势状态（来源：摄像头识别 或 鼠标模拟）
 * IDLE=无输入、HOVER=悬停、PINCH=捏合（绽放/抓取照片）、OPEN=张开（绽放）
 */
export enum Gesture {
  IDLE = 'IDLE',
  HOVER = 'HOVER',
  PINCH = 'PINCH',
  OPEN = 'OPEN'
}

/** 单帧手部识别结果：归一化坐标(0~1) + 手势 + 是否有手在画面中 */
export interface HandData {
  x: number; // Normalized 0-1
  y: number; // Normalized 0-1
  gesture: Gesture;
  isPresent: boolean;
}

/** 相册中每张照片的布局数据（位置 + 朝向） */
export interface PhotoData {
  id: string;
  url: string;
  position: [number, number, number];
  rotation: [number, number, number];
}

/** Web Audio 分析器每帧输出的音乐数据 */
export interface AudioData {
  averageFrequency: number; // 0-255，全部频段的平均值，用作「节拍强度」
  frequencyData: Uint8Array; // 各频段能量原始数据
}

/** 「圣诞布置」设置面板可调整的场景参数 */
export interface SceneConfig {
  particleCount: number;   // 星光粒子数量
  boxCount: number;        // 礼物盒数量
  bellCount: number;       // 彩球数量
  particleColor1: string;  // 粒子主色
  particleColor2: string;  // 粒子点缀色
  boxColor1: string;       // 礼盒颜色 A
  boxColor2: string;       // 礼盒颜色 B
  bellColor: string;       // 彩球颜色
}