/**
 * 全局常量：树体尺寸、默认粒子数、配色方案、内置相册示例图
 */

// 3D 场景核心尺寸/数量参数（被 ParticleTree/Ornaments/GarlandLights 等共用）
export const PARTICLE_COUNT = 6000;  // 默认星光粒子数
export const PARTICLE_SIZE = 0.06;   // 单粒子基准缩放
export const TREE_HEIGHT = 15;       // 树高（世界坐标单位）
export const TREE_RADIUS_BASE = 6;   // 树底部半径
export const CAMERA_FOV = 45;        // 相机视场角

// 主题色板：午夜深蓝背景 + 暖金/圣诞红/奶白/冰蓝
export const COLOR_PALETTE = {
  primary: '#ffd98a',   // 暖金光
  secondary: '#ff5964', // 圣诞红
  accent: '#fff7e6',    // 奶白高光
  ice: '#9fd8ff',       // 冰蓝微光
  bg: '#070b18'         // 午夜深蓝
};

// Helper to generate data URI - ensures no network errors for default images
// 用内联 SVG 生成占位示例图（data URI），不依赖网络请求，自带旋转动效
const generatePlaceholder = (text: string, bg: string, color: string) => {
  const svg = `
  <svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="${bg}" opacity="0.85"/>
    <rect width="100%" height="100%" fill="none" stroke="${color}" stroke-width="8" stroke-opacity="0.6"/>
    <circle cx="200" cy="200" r="60" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="6,6">
      <animateTransform attributeName="transform" type="rotate" from="0 200 200" to="360 200 200" dur="12s" repeatCount="indefinite"/>
    </circle>
    <text x="50%" y="50%" font-family="serif" font-size="26" fill="${color}" font-weight="bold" dominant-baseline="middle" text-anchor="middle">${text}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
};

// 内置相册示例图（8 张），用户可在「回忆相册」中删除（删除状态持久化）
export const GALLERY_IMAGES = [
  'gallery/3cd9ff667a7d3475f10920e19034b9f2.jpg',
  'gallery/3d26d1de1a73d02990170f49da7cf778.jpg',
  'gallery/811a939d560ebe41e48b692896d0f673.jpg',
  'gallery/d61217e65f9359a6c889c92f3753556c.jpg',
  'gallery/f965690d8acbd1b9e8b1476fca8589f3.jpg',
  'gallery/54a4250dd301e136cc525f8501ba8cfb.jpg',
  'gallery/507d12ab3fd285e39640022ecf132c0b.jpg',
  'gallery/addc817163dd480a6ab489d102e4d90c.jpg',
  'gallery/e0c98eb22e3cbbeeadf2735a2cedf0eb.jpg',
  'gallery/fcd5dc4b95f10ebd874f64469b677123.jpg',
  'gallery/2c773952148978c6bdd0ddf350a1a295.jpg',
  'gallery/24d7bdfd1522577a549d768a8bc55388.jpg',
  'gallery/47b67192603b077bf21bad8890b456f6.jpg',
  'gallery/97f1dfdd3c723310d7a03ded3ba042c5.jpg',
  'gallery/577b91510c9b6ab2d1b4055e45795ccf.jpg',
  'gallery/cb5b645e6fff7d01a294aa6b5c13d244.jpg',
  'gallery/d7ba244288d3a1405dc1175251238f9a.jpg',
  'gallery/e66188149ccb90b805ec5f6b535a37dd.jpg',
  'gallery/f916298808ce75ec7ae5bbd8f0be792a.jpg',
  'gallery/847be15356d63485be54170d7cca96a0.jpg',
  'gallery/80e4439175f36949ce5b0e75a8c99bb9.jpg',
  'gallery/21a5d847b4ae8b1f9247dc862def7bdf.jpg',
  'gallery/3df2dcbecc87ed43b1261b86e411a911.jpg',
  'gallery/ccc322b69e523acac1b11b99cadb9d37.jpg',
  'gallery/e56f047b001e1884c6c87712eb791b5e.jpg',
  'gallery/150dbf062f490b248ff69acb9eb8d56e.jpg',
];
