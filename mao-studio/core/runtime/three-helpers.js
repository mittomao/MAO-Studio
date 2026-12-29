/**
 * explainer-video · core/runtime/three-helpers.js
 * Studio Three.js PBR Environment, Procedural Metallic 3D Devices (MacBook, iPhone, Spatial Glass Cards),
 * Isometric Miniature Builders, and 3D-to-2D Screen Projection for ExplainerStage.
 */

import * as THREE from "/node_modules/three/build/three.module.js";
import { GLTFLoader } from "/node_modules/three/examples/jsm/loaders/GLTFLoader.js";

export { THREE, GLTFLoader };

/**
 * Generates a procedural studio reflection environment texture so PBR metallic materials
 * (`metalness: 0.85, roughness: 0.18`) gleam like Apple Keynote titanium with ZERO external .hdr files!
 */
function buildProceduralStudioEnv(renderer) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");

  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, "#1E293B");
  sky.addColorStop(0.38, "#0F172A");
  sky.addColorStop(0.5, "#334155");
  sky.addColorStop(0.54, "#090D16");
  sky.addColorStop(1, "#020617");
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 256);

  // Studio softbox highlights
  const boxes = [
    { x: 90, y: 36, w: 120, h: 42, col: "rgba(255,255,255,0.92)" },
    { x: 310, y: 28, w: 140, h: 48, col: "rgba(186,230,253,0.88)" },
    { x: 210, y: 95, w: 90, h: 26, col: "rgba(253,224,71,0.55)" },
  ];
  for (const b of boxes) {
    g.fillStyle = b.col;
    g.fillRect(b.x, b.y, b.w, b.h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const rt = pmrem.fromEquirectangular(tex);
    pmrem.dispose();
    tex.dispose();
    return rt.texture;
  } catch {
    return tex;
  }
}

/**
 * Creates a deterministic Three.js WebGL stage synchronized with `ExplainerStage` (16:9 & 9:16).
 */
export function createThreeStage(stage, opts = {}) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: opts.alpha ?? true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(stage.W, stage.H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1.18;
  if (opts.shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  stage.glContainer.innerHTML = "";
  stage.glContainer.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  if (opts.background) {
    scene.background = new THREE.Color(opts.background);
  }
  if (opts.fog) {
    scene.fog = new THREE.FogExp2(opts.fog.color || 0x060913, opts.fog.density || 0.032);
  }
  scene.environment = buildProceduralStudioEnv(renderer);

  const camera = opts.orthographic
    ? new THREE.OrthographicCamera(-10, 10, 10 * (stage.H / stage.W), -10 * (stage.H / stage.W), 0.1, 200)
    : new THREE.PerspectiveCamera(opts.fov || 40, stage.W / stage.H, 0.1, 300);

  camera.position.set(...(opts.cameraPos || [0, 3.2, 9.5]));
  camera.lookAt(...(opts.lookAt || [0, 0, 0]));

  // Studio 3-point lighting
  const hemi = new THREE.HemisphereLight(opts.skyLight || 0xe0f2fe, opts.groundLight || 0x0f172a, opts.hemiIntensity ?? 0.9);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(opts.keyColor || 0xffffff, opts.keyIntensity ?? 2.2);
  key.position.set(...(opts.keyPos || [6, 10, 8]));
  if (opts.shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
  }
  scene.add(key);

  const rim = new THREE.PointLight(opts.rimColor || 0x38bdf8, opts.rimIntensity ?? 2.6, 35);
  rim.position.set(...(opts.rimPos || [-7, 4, -5]));
  scene.add(rim);

  const fill = new THREE.PointLight(opts.fillColor || 0xa855f7, opts.fillIntensity ?? 1.4, 30);
  fill.position.set(...(opts.fillPos || [7, -3, 4]));
  scene.add(fill);

  const prevResize = stage._onResizeHook;
  stage.onResize((w, h, p) => {
    if (prevResize) prevResize(w, h, p);
    renderer.setSize(w, h, false);
    if (camera.isPerspectiveCamera) {
      camera.aspect = w / h;
    } else {
      const span = opts.orthoSpan || 10;
      camera.left = -span;
      camera.right = span;
      camera.top = span * (h / w);
      camera.bottom = -span * (h / w);
    }
    camera.updateProjectionMatrix();
  });

  return {
    THREE,
    renderer,
    scene,
    camera,
    lights: { hemi, key, rim, fill },
    render() {
      renderer.render(scene, camera);
    },
    project(vec3) {
      const v = vec3.clone().project(camera);
      return {
        x: (v.x * 0.5 + 0.5) * stage.W,
        y: (-v.y * 0.5 + 0.5) * stage.H,
        visible: v.z >= -1 && v.z <= 1,
      };
    },
  };
}

/**
 * Builds a procedural anodized-titanium 3D Laptop (MacBook Pro style) with a live dynamic HTML5 Canvas screen!
 */
export function build3DLaptop(opts = {}) {
  const group = new THREE.Group();
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = opts.screenW || 1024;
  screenCanvas.height = opts.screenH || 640;
  const screenCtx = screenCanvas.getContext("2d");
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;

  const metalMat = new THREE.MeshStandardMaterial({
    color: opts.bodyColor || 0x94a3b8,
    metalness: 0.86,
    roughness: 0.22,
  });
  const darkDeckMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.35,
    roughness: 0.65,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x05070c,
    metalness: 0.2,
    roughness: 0.18,
  });
  const displayMat = new THREE.MeshBasicMaterial({ map: screenTex });

  // Base chassis
  const baseW = 4.6;
  const baseD = 3.1;
  const baseH = 0.13;
  const base = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseD), metalMat);
  group.add(base);

  // Keyboard well
  const keys = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.84, 0.02, baseD * 0.52), darkDeckMat);
  keys.position.set(0, baseH * 0.5 + 0.005, -0.22);
  group.add(keys);

  // Trackpad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 0.015, 0.82),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 })
  );
  pad.position.set(0, baseH * 0.5 + 0.004, 0.92);
  group.add(pad);

  // Hinged Lid Pivot at rear edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, baseH * 0.5, -baseD * 0.5 + 0.06);
  group.add(lidPivot);

  const lidH = 2.95;
  const lidThick = 0.08;
  const lidShell = new THREE.Mesh(new THREE.BoxGeometry(baseW, lidH, lidThick), metalMat);
  lidShell.position.set(0, lidH * 0.5, 0);
  lidPivot.add(lidShell);

  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(baseW - 0.12, lidH - 0.12), bezelMat);
  bezel.position.set(0, lidH * 0.5, lidThick * 0.5 + 0.002);
  lidPivot.add(bezel);

  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(baseW - 0.28, lidH - 0.32), displayMat);
  screenMesh.position.set(0, lidH * 0.5 - 0.02, lidThick * 0.5 + 0.006);
  lidPivot.add(screenMesh);

  lidPivot.rotation.x = opts.openAngle ?? -0.18; // slightly reclined open laptop

  return {
    group,
    lidPivot,
    screenCanvas,
    screenCtx,
    updateScreen(drawFn) {
      drawFn(screenCtx, screenCanvas.width, screenCanvas.height);
      screenTex.needsUpdate = true;
    },
  };
}

/**
 * Builds a sleek 3D Titanium Smartphone with live dynamic CanvasTexture screen & Dynamic Island!
 */
export function build3DPhone(opts = {}) {
  const group = new THREE.Group();
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = opts.screenW || 540;
  screenCanvas.height = opts.screenH || 1120;
  const screenCtx = screenCanvas.getContext("2d");
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;

  const frameMat = new THREE.MeshStandardMaterial({
    color: opts.bodyColor || 0xcbd5e1,
    metalness: 0.9,
    roughness: 0.18,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: opts.backColor || 0x1e293b,
    metalness: 0.5,
    roughness: 0.35,
  });

  const pw = 2.15;
  const ph = 4.45;
  const pd = 0.22;

  const body = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), frameMat);
  group.add(body);

  const bezel = new THREE.Mesh(
    new THREE.PlaneGeometry(pw - 0.08, ph - 0.08),
    new THREE.MeshBasicMaterial({ color: 0x04060a })
  );
  bezel.position.z = pd * 0.5 + 0.002;
  group.add(bezel);

  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(pw - 0.18, ph - 0.2),
    new THREE.MeshBasicMaterial({ map: screenTex })
  );
  display.position.z = pd * 0.5 + 0.006;
  group.add(display);

  // Back camera module
  const camBump = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.06), backMat);
  camBump.position.set(-0.48, 1.55, -pd * 0.5 - 0.02);
  group.add(camBump);

  return {
    group,
    screenCanvas,
    screenCtx,
    updateScreen(drawFn) {
      drawFn(screenCtx, screenCanvas.width, screenCanvas.height);
      screenTex.needsUpdate = true;
    },
  };
}

function buildProceduralGlbRig(model) {
  model.updateMatrixWorld(true);
  const allMeshes = [];
  model.traverse((o) => {
    if (o.isMesh) allMeshes.push(o);
  });
  if (!allMeshes.length) return null;

  const boxOf = (objs) => {
    const b = new THREE.Box3();
    for (const o of objs) b.expandByObject(o);
    return b;
  };
  const makePivotAt = (parent, worldPos) => {
    const g = new THREE.Group();
    g.position.copy(parent.worldToLocal(worldPos.clone()));
    parent.add(g);
    g.updateMatrixWorld(true);
    return g;
  };

  const headMain = allMeshes.find((m) => /sculpted_chibi_head|^head$/i.test(m.name));
  const headBox = headMain ? boxOf([headMain]) : null;
  const headCenter = headBox ? headBox.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 1.0, 0);
  const neckPos = headBox
    ? new THREE.Vector3(headCenter.x, headBox.min.y + 0.02, headCenter.z)
    : new THREE.Vector3(0, 0.85, 0);

  const headPivot = makePivotAt(model, neckPos);

  const headNameRe = /head|ear|eye|brow|lash|nose|mouth|smile|tongue|lip|scalp|hair|fringe|bang|tuft|lock|headband/i;
  const headMeshes = [];
  for (const m of allMeshes) {
    const mb = boxOf([m]);
    const mc = mb.getCenter(new THREE.Vector3());
    if (headNameRe.test(m.name) || (headBox && mc.y >= headBox.min.y + 0.03)) {
      headMeshes.push(m);
    }
  }
  for (const m of headMeshes) headPivot.attach(m);

  // Mouth sub-pivot inside headPivot
  const mouthMeshes = headMeshes.filter((m) => /mouth|smile|tongue|lip/i.test(m.name));
  let mouthPivot = null;
  if (mouthMeshes.length) {
    const mCenter = boxOf(mouthMeshes).getCenter(new THREE.Vector3());
    mouthPivot = makePivotAt(headPivot, mCenter);
    for (const m of mouthMeshes) mouthPivot.attach(m);
  }

  // Eye sub-pivots inside headPivot (for blinking)
  const eyeMeshes = headMeshes.filter((m) => /eye|eyelid|eyelash|reflection/i.test(m.name) && !/eyebrow/i.test(m.name));
  const eyeLPivots = [];
  const eyeRPivots = [];
  const leftEyes = [];
  const rightEyes = [];
  for (const m of eyeMeshes) {
    const mc = boxOf([m]).getCenter(new THREE.Vector3());
    if (mc.x < headCenter.x) leftEyes.push(m);
    else rightEyes.push(m);
  }
  if (leftEyes.length) {
    const p = makePivotAt(headPivot, boxOf(leftEyes).getCenter(new THREE.Vector3()));
    for (const m of leftEyes) p.attach(m);
    eyeLPivots.push(p);
  }
  if (rightEyes.length) {
    const p = makePivotAt(headPivot, boxOf(rightEyes).getCenter(new THREE.Vector3()));
    for (const m of rightEyes) p.attach(m);
    eyeRPivots.push(p);
  }

  // Eyebrow sub-pivots inside headPivot
  const browMeshes = headMeshes.filter((m) => /eyebrow|brow/i.test(m.name));
  let browLPivot = null;
  let browRPivot = null;
  const leftBrows = [];
  const rightBrows = [];
  for (const m of browMeshes) {
    const mc = boxOf([m]).getCenter(new THREE.Vector3());
    if (mc.x < headCenter.x) leftBrows.push(m);
    else rightBrows.push(m);
  }
  if (leftBrows.length) {
    browLPivot = makePivotAt(headPivot, boxOf(leftBrows).getCenter(new THREE.Vector3()));
    for (const m of leftBrows) browLPivot.attach(m);
  }
  if (rightBrows.length) {
    browRPivot = makePivotAt(headPivot, boxOf(rightBrows).getCenter(new THREE.Vector3()));
    for (const m of rightBrows) browRPivot.attach(m);
  }

  // Left/Right Arm pivots at shoulder height
  const bodyCenter = boxOf(allMeshes).getCenter(new THREE.Vector3());
  const armMeshes = allMeshes.filter((m) => !headMeshes.includes(m) && /sleeve|arm|palm|finger|fingertip|thumb/i.test(m.name));
  const leftArm = [];
  const rightArm = [];
  for (const m of armMeshes) {
    const mc = boxOf([m]).getCenter(new THREE.Vector3());
    if (mc.x < bodyCenter.x) leftArm.push(m);
    else rightArm.push(m);
  }
  let armLPivot = null;
  let armRPivot = null;
  if (leftArm.length) {
    const ab = boxOf(leftArm);
    const ac = ab.getCenter(new THREE.Vector3());
    armLPivot = makePivotAt(model, new THREE.Vector3(ac.x, ab.max.y - 0.04, ac.z));
    for (const m of leftArm) armLPivot.attach(m);
  }
  if (rightArm.length) {
    const ab = boxOf(rightArm);
    const ac = ab.getCenter(new THREE.Vector3());
    armRPivot = makePivotAt(model, new THREE.Vector3(ac.x, ab.max.y - 0.04, ac.z));
    for (const m of rightArm) armRPivot.attach(m);
  }

  return { headPivot, mouthPivot, eyeLPivots, eyeRPivots, browLPivot, browRPivot, armLPivot, armRPivot };
}

/**
 * Loads a .glb / .gltf character model, normalizes its height and ground origin via Box3,
 * wires THREE.AnimationMixer for deterministic playback via mixer.setTime(t), and adds
 * automatic mesh-based facial/head/arm rigging when embedded skeletal clips are absent.
 */
export async function loadGlbCharacter(url, opts = {}) {
  const targetHeight = opts.targetHeight ?? 1.65;
  const basePos = opts.position || [0, 0, 0];
  const baseRotY = opts.rotationY ?? 0;
  const blinkOffset = opts.blinkOffset ?? 0;

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene || gltf.scenes?.[0];
  if (!model) throw new Error(`Empty GLTF scene: ${url}`);

  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const scale = rawSize.y > 0.001 ? targetHeight / rawSize.y : 1;
  model.scale.setScalar(scale);

  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;

  const root = new THREE.Group();
  root.add(model);
  root.position.set(basePos[0], basePos[1], basePos[2]);
  root.rotation.y = baseRotY;

  const mixer = new THREE.AnimationMixer(model);
  const clips = gltf.animations || [];
  const pickClip = (patterns) =>
    clips.find((cl) => patterns.some((p) => cl.name.toLowerCase().includes(p))) || null;

  const talkClip = pickClip(["talk", "speak", "mouth"]) || clips[0] || null;
  const idleClip = pickClip(["idle", "stand", "breath"]) || clips[0] || null;
  const happyClip = pickClip(["happy", "wave", "cheer"]) || talkClip;
  const shockClip = pickClip(["shock", "surprise"]) || talkClip;
  const talkAction = talkClip ? mixer.clipAction(talkClip) : null;
  const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
  const happyAction = happyClip ? mixer.clipAction(happyClip) : null;
  const shockAction = shockClip ? mixer.clipAction(shockClip) : null;
  let activeAction = null;

  const rig = clips.length === 0 ? buildProceduralGlbRig(model) : null;

  // Collect morphTarget meshes (Blink, Jaw_Open, Mouth_Wide, Mouth_O)
  const morphMeshes = [];
  model.traverse((obj) => {
    if (obj.isMesh && obj.morphTargetDictionary && obj.morphTargetInfluences) {
      morphMeshes.push(obj);
    }
  });

  return {
    root,
    isGlb: true,
    update(t, { speaking = false, mood = "happy", lookYaw = 0 } = {}) {
      let next = idleAction || talkAction;
      if (speaking) {
        if (mood === "shock" && shockAction) next = shockAction;
        else if (mood === "happy" && happyAction && Math.floor(t / 3) % 2 === 1) next = happyAction;
        else next = talkAction || idleAction;
      }
      if (next && next !== activeAction) {
        if (activeAction) activeAction.stop();
        next.reset().play();
        activeAction = next;
      }
      if (activeAction) {
        mixer.setTime(t);
      }

      // Drive facial morphTargets (Blink & Lip-sync) if available
      if (morphMeshes.length) {
        const blinkT = (t + blinkOffset) % 3.1;
        const blinkVal = blinkT > 2.95 ? 1.0 : 0.0;
        const syllable = speaking ? Math.abs(Math.sin(t * 11.5) * 0.65 + Math.sin(t * 17.3) * 0.35) : 0;
        for (const m of morphMeshes) {
          const dict = m.morphTargetDictionary;
          const inf = m.morphTargetInfluences;
          if ("Blink" in dict) inf[dict["Blink"]] = blinkVal;
          if ("Jaw_Open" in dict) inf[dict["Jaw_Open"]] = speaking ? Math.min(1, 0.25 + syllable * 0.75) : 0;
          if ("Mouth_O" in dict) inf[dict["Mouth_O"]] = speaking ? Math.max(0, Math.sin(t * 8.2)) * 0.45 : 0;
          if ("Mouth_Wide" in dict) inf[dict["Mouth_Wide"]] = mood === "happy" ? 0.35 : 0;
        }
      }

      if (rig) {
        const { headPivot, mouthPivot, eyeLPivots, eyeRPivots, browLPivot, browRPivot, armLPivot, armRPivot } = rig;
        // Natural blink every ~3.1s (staggered per character)
        const blinkT = (t + blinkOffset) % 3.1;
        const blinkY = blinkT > 2.95 ? 0.12 : mood === "shock" ? 1.18 : 1.0;
        for (const ep of eyeLPivots) ep.scale.y = blinkY;
        for (const ep of eyeRPivots) ep.scale.y = blinkY;

        // Expressive eyebrows
        const browRaise = mood === "shock" ? 0.025 : mood === "happy" && speaking ? 0.014 : 0;
        const browTilt = mood === "angry" ? 0.22 : mood === "sad" ? -0.18 : 0;
        if (browLPivot) {
          browLPivot.position.y += 0; // keep base; offset via rotation & subtle y scale
          browLPivot.rotation.z = -browTilt;
          browLPivot.scale.y = 1 + browRaise * 8;
        }
        if (browRPivot) {
          browRPivot.rotation.z = browTilt;
          browRPivot.scale.y = 1 + browRaise * 8;
        }

        // Mouth animation (syllable cadence when speaking)
        if (mouthPivot) {
          if (speaking) {
            const syllable = Math.abs(Math.sin(t * 11.5) * 0.6 + Math.sin(t * 17.3) * 0.4);
            mouthPivot.scale.y = 0.55 + syllable * 1.15;
            mouthPivot.scale.x = 0.96 + syllable * 0.12;
          } else {
            mouthPivot.scale.y = mood === "shock" ? 1.25 : 0.68;
            mouthPivot.scale.x = 1.0;
          }
        }

        // Head nodding, tilting, and looking toward partner
        headPivot.rotation.x = speaking
          ? Math.sin(t * 4.4) * 0.09 + (mood === "sad" ? 0.08 : -0.02)
          : Math.sin(t * 2.0) * 0.04;
        headPivot.rotation.z = speaking ? Math.sin(t * 2.4) * 0.08 : Math.sin(t * 1.2) * 0.03;
        headPivot.rotation.y = speaking
          ? lookYaw * 0.3 + Math.sin(t * 1.8) * 0.10
          : lookYaw * 0.85;

        // Arm gestures
        if (armLPivot) {
          armLPivot.rotation.x = speaking ? -0.12 + Math.sin(t * 4.6) * 0.14 : Math.sin(t * 1.8) * 0.02;
          armLPivot.rotation.z = speaking ? 0.06 + Math.sin(t * 3.1) * 0.06 : 0;
        }
        if (armRPivot) {
          armRPivot.rotation.x = speaking ? -0.12 - Math.sin(t * 4.6) * 0.14 : Math.sin(t * 1.8) * 0.02;
          armRPivot.rotation.z = speaking ? -0.06 - Math.sin(t * 3.1) * 0.06 : 0;
        }
      }

      const bob = speaking ? Math.abs(Math.sin(t * 7.2)) * 0.025 : Math.sin(t * 2.0) * 0.01;
      root.position.y = basePos[1] + bob;
      root.rotation.y = baseRotY + (speaking ? Math.sin(t * 2.5) * 0.05 : 0);
    },
  };
}

/**
 * Builds a lightweight, themed 3D stage environment (ground, backdrop, props, lights,
 * and deterministic weather/ambient motion) for `bilingual-shadowing-reel`.
 */
export function buildBilingualEnvironment3D(scene, envType = "street") {
  const type = String(envType || "street").toLowerCase();
  const THEMES = {
    street: { sky: 0x3b6e8c, ground: 0x334155, wall: 0x2c5270, sun: 0xfffbeb, sunInt: 2.0 },
    park: { sky: 0x4ea8de, ground: 0x3f7d4c, wall: 0x3b82a6, sun: 0xfffbeb, sunInt: 2.2 },
    cafe: { sky: 0x3b2820, ground: 0x5c4033, wall: 0x4a3228, sun: 0xfde68a, sunInt: 1.8 },
    classroom: { sky: 0x2d4059, ground: 0x6b4f3a, wall: 0x354b68, sun: 0xfef3c7, sunInt: 1.9 },
    rain: { sky: 0x1e293b, ground: 0x1f2937, wall: 0x172130, sun: 0xcbd5e1, sunInt: 1.4 },
    night: { sky: 0x0b132b, ground: 0x162038, wall: 0x090f24, sun: 0x93c5fd, sunInt: 1.3 },
  };
  const cfg = THEMES[type] || THEMES.street;

  scene.background = new THREE.Color(cfg.sky);
  scene.fog = new THREE.Fog(cfg.sky, 6.5, 16);

  const hemi = new THREE.HemisphereLight(0xdbeafe, cfg.ground, type === "night" || type === "rain" ? 0.85 : 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(cfg.sun, cfg.sunInt);
  sun.position.set(2.6, 4.6, 3.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 14;
  sun.shadow.camera.left = -3.4;
  sun.shadow.camera.right = 3.4;
  sun.shadow.camera.top = 3.4;
  sun.shadow.camera.bottom = -1.0;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0x38bdf8, 0.85);
  rim.position.set(-3, 2.5, -2.5);
  scene.add(rim);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    new THREE.MeshStandardMaterial({ color: cfg.ground, roughness: type === "rain" ? 0.35 : 0.85, metalness: type === "rain" ? 0.25 : 0.05 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 8),
    new THREE.MeshStandardMaterial({ color: cfg.wall, roughness: 0.95 })
  );
  backWall.position.set(0, 3.5, -3.8);
  scene.add(backWall);

  const updaters = [];

  if (type === "street" || type === "rain") {
    // Dashed street markings & distant building silhouettes
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 });
    for (let i = -2; i <= 2; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.01, 0.10), stripeMat);
      stripe.position.set(i * 0.95, 0.006, 0.48);
      scene.add(stripe);
    }
    const bldMat = new THREE.MeshStandardMaterial({ color: type === "rain" ? 0x0f172a : 0x1e3a5f, roughness: 0.9 });
    for (const [bx, bw, bh] of [[-2.4, 0.9, 2.6], [-1.3, 0.75, 2.0], [1.4, 0.85, 2.3], [2.45, 0.95, 2.8]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.6), bldMat);
      b.position.set(bx, bh / 2, -2.9);
      scene.add(b);
    }
    // Street lamp on far left
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 }));
    pole.position.set(-1.95, 1.1, -1.2);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    bulb.position.set(-1.95, 2.22, -1.2);
    scene.add(pole, bulb);
  }

  if (type === "park") {
    const pathMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 12), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 }));
    pathMesh.rotation.x = -Math.PI / 2;
    pathMesh.position.y = 0.005;
    pathMesh.receiveShadow = true;
    scene.add(pathMesh);
    for (const [tx, tz, sc] of [[-1.8, -1.7, 1.0], [1.85, -1.9, 1.15]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * sc, 0.12 * sc, 0.85 * sc, 8), new THREE.MeshStandardMaterial({ color: 0x78350f }));
      trunk.position.set(tx, 0.42 * sc, tz);
      trunk.castShadow = true;
      const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.55 * sc, 14, 14), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 }));
      leaves.position.set(tx, 1.15 * sc, tz);
      leaves.castShadow = true;
      scene.add(trunk, leaves);
    }
  }

  if (type === "classroom") {
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.25, 0.08), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    boardFrame.position.set(0, 1.45, -2.2);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.62, 1.08, 0.09), new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 }));
    board.position.set(0, 1.45, -2.18);
    scene.add(boardFrame, board);
  }

  if (type === "cafe") {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.68, 0.6), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }));
    counter.position.set(0, 0.34, -1.8);
    counter.receiveShadow = true;
    scene.add(counter);
  }

  if (type === "rain") {
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    const clouds = [];
    for (const cx of [-1.2, 0.1, 1.3]) {
      const cg = new THREE.Group();
      for (const [ox, oy, r] of [[-0.25, 0, 0.24], [0, 0.08, 0.30], [0.26, -0.02, 0.22]]) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), cloudMat);
        s.position.set(ox, oy, 0);
        cg.add(s);
      }
      cg.position.set(cx, 2.25, -1.4);
      scene.add(cg);
      clouds.push({ g: cg, baseX: cx });
    }
    const dropGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 4);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.65 });
    const drops = [];
    for (let i = 0; i < 36; i++) {
      const d = new THREE.Mesh(dropGeo, dropMat);
      const rx = ((i * 37) % 40) / 10 - 2.0;
      const rz = ((i * 19) % 24) / 10 - 1.4;
      d.position.set(rx, 0, rz);
      scene.add(d);
      drops.push({ m: d, phase: (i * 0.17) % 1 });
    }
    updaters.push((t) => {
      for (const c of clouds) c.g.position.x = c.baseX + Math.sin(t * 0.5 + c.baseX) * 0.12;
      for (const d of drops) d.m.position.y = 2.4 - ((t * 1.9 + d.phase) % 1) * 2.5;
    });
  }

  if (type === "night") {
    const moon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
    moon.position.set(1.5, 2.2, -3.2);
    scene.add(moon);
    const starGeo = new THREE.SphereGeometry(0.025, 6, 6);
    const stars = [];
    for (let i = 0; i < 18; i++) {
      const st = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      st.position.set(((i * 43) % 44) / 10 - 2.2, 1.3 + ((i * 17) % 12) / 10, -3.3);
      scene.add(st);
      stars.push({ m: st, phase: i * 0.7 });
    }
    updaters.push((t) => {
      for (const s of stars) s.m.scale.setScalar(0.6 + 0.5 * Math.abs(Math.sin(t * 2.2 + s.phase)));
    });
  }

  return (t) => {
    for (const fn of updaters) fn(t);
  };
}

/**
 * Fallback Stylized 3D Character built procedurally with Three.js PBR materials,
 * blinking eyes, animated mouth, and soft shadows when .glb files are not yet provided.
 */
export function createStylizedActor3D(opts = {}) {
  const basePos = opts.position || [0, 0, 0];
  const baseRotY = opts.rotationY ?? 0;
  const scale = opts.scale ?? 1.0;
  const primaryColor = opts.primaryColor ?? 0x38bdf8;
  const skinColor = opts.skinColor ?? 0xfde6c4;

  const root = new THREE.Group();
  root.position.set(basePos[0], basePos[1], basePos[2]);
  root.rotation.y = baseRotY;
  root.scale.setScalar(scale);

  const bodyMat = new THREE.MeshPhysicalMaterial({ color: primaryColor, roughness: 0.35, metalness: 0.05, clearcoat: 0.25 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.55, metalness: 0.02 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x17171d, roughness: 0.3 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.4 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.36, 8, 18), bodyMat);
  torso.position.y = 0.46;
  torso.castShadow = true;
  root.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.08;
  root.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 24), skinMat);
  head.scale.set(1.06, 0.96, 0.95);
  head.castShadow = true;
  headGroup.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 14), whiteMat);
  eyeL.position.set(-0.13, 0.04, 0.31);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.13;
  headGroup.add(eyeL, eyeR);

  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), darkMat);
  pupilL.position.set(-0.125, 0.04, 0.365);
  const pupilR = pupilL.clone();
  pupilR.position.x = 0.125;
  headGroup.add(pupilL, pupilR);

  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14), mouthMat);
  mouth.position.set(0, -0.14, 0.32);
  mouth.scale.set(1.3, 0.45, 0.6);
  headGroup.add(mouth);

  const armGeo = new THREE.CapsuleGeometry(0.07, 0.26, 6, 12);
  const armL = new THREE.Mesh(armGeo, bodyMat);
  armL.position.set(-0.36, 0.50, 0.04);
  armL.rotation.z = 0.35;
  armL.castShadow = true;
  const armR = new THREE.Mesh(armGeo, bodyMat);
  armR.position.set(0.36, 0.50, 0.04);
  armR.rotation.z = -0.35;
  armR.castShadow = true;
  root.add(armL, armR);

  return {
    root,
    isGlb: false,
    update(t, { speaking = false, mood = "happy" } = {}) {
      const bob = speaking ? Math.abs(Math.sin(t * 7.5)) * 0.05 : Math.sin(t * 2.2) * 0.015;
      root.position.y = basePos[1] + bob;
      root.rotation.y = baseRotY + (speaking ? Math.sin(t * 2.8) * 0.10 : 0);

      // Periodic blink every ~3.2s
      const blinkCycle = t % 3.2;
      const eyeScaleY = blinkCycle > 3.05 ? 0.15 : mood === "shock" ? 1.25 : 1.0;
      eyeL.scale.y = eyeScaleY;
      eyeR.scale.y = eyeScaleY;

      // Mouth & gesture animation
      mouth.scale.y = speaking ? 0.5 + Math.abs(Math.sin(t * 14)) * 1.15 : 0.32;
      headGroup.rotation.x = speaking ? Math.sin(t * 6.0) * 0.08 : Math.sin(t * 1.8) * 0.02;
      armL.rotation.x = speaking ? Math.sin(t * 5.0) * 0.35 : 0;
      armR.rotation.x = speaking ? -Math.sin(t * 5.0) * 0.35 : 0;
    },
  };
}
