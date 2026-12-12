/* 네온 RPG — 부팅: Three.js WebGPU 렌더러(r187)를 불러온 뒤 게임 스크립트를 순서대로 실행
   WebGPU를 지원하지 않는 브라우저에서는 Three.js가 자동으로 WebGL2 백엔드로 대신 그린다. */
(function () {
const VER = '0.187.0';
const CDNS = ['https://cdn.jsdelivr.net/npm/three@' + VER, 'https://unpkg.com/three@' + VER];
const loadEl = document.getElementById('load');

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error(src));
    document.body.appendChild(s);
  });
}

async function boot() {
  let THREE = null;
  for (const base of CDNS) {
    try {
      THREE = await import(base + '/build/three.webgpu.js');
      break;
    } catch (e) { THREE = null; }
  }
  if (!THREE) { loadEl.textContent = '3D 엔진을 불러오지 못했어요. 인터넷 연결을 확인해 주세요 😢'; return; }
  window.THREE = Object.assign({}, THREE);
  window.TSL = THREE.TSL;
  try {
    for (const f of ['bloom', 'world', 'models', 'pets', 'game']) await loadScript('js/' + f + '.js');
  } catch (e) { loadEl.textContent = '게임 파일을 불러오지 못했어요 😢'; }
}
boot();
})();
