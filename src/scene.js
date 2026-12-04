const MAP_WIDTH = 80;
const MAP_HEIGHT = 25;
const FOV = Math.PI / 2.8;
const WALL_HEIGHT = 2.65;
const ROOM_LIGHTS = [];
const BLACKOUT_ZONES = [
  { x: 13.5, z: 13 },
  { x: 37.5, z: 9.5 }
];
const BLACKOUT_DURATION = 1.35;
const PLAYER_RADIUS = 0.18;
const PLAYER_COLLISION_OFFSETS = [
  [0, 0],
  [PLAYER_RADIUS, 0], [-PLAYER_RADIUS, 0], [0, PLAYER_RADIUS], [0, -PLAYER_RADIUS],
  [PLAYER_RADIUS * Math.SQRT1_2, PLAYER_RADIUS * Math.SQRT1_2],
  [PLAYER_RADIUS * Math.SQRT1_2, -PLAYER_RADIUS * Math.SQRT1_2],
  [-PLAYER_RADIUS * Math.SQRT1_2, PLAYER_RADIUS * Math.SQRT1_2],
  [-PLAYER_RADIUS * Math.SQRT1_2, -PLAYER_RADIUS * Math.SQRT1_2]
];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smoothstep = (value) => value * value * (3 - 2 * value);
const ENVIRONMENTS = [
  { ceilingTop: [3, 2, 1], ceilingBottom: [0, 0, 0], floorTop: [5, 4, 1], floorBottom: [1, 1, 0], wall: [174, 137, 43] },
  { ceilingTop: [2, 2, 1], ceilingBottom: [0, 0, 0], floorTop: [3, 2, 1], floorBottom: [0, 0, 0], wall: [132, 101, 31] },
  { ceilingTop: [3, 2, 1], ceilingBottom: [0, 0, 0], floorTop: [4, 3, 1], floorBottom: [1, 1, 0], wall: [168, 129, 38] }
];
const ENVIRONMENT_BOUNDARIES = [22.5, 52];
const PORTRAIT_PALETTES = [
  { background: "#65705f", hair: "#332c27", skin: "#c5a27f", dress: "#65707a", ribbon: "#a76d56", frame: "#9d8451" },
  { background: "#73705a", hair: "#272927", skin: "#c6aa8e", dress: "#80715d", ribbon: "#9b7856", frame: "#817044" },
  { background: "#596b68", hair: "#3d3027", skin: "#d1b28c", dress: "#596a62", ribbon: "#a16b52", frame: "#a28a62" },
  { background: "#786958", hair: "#302b2d", skin: "#c5a284", dress: "#77726d", ribbon: "#a78461", frame: "#8d7449" },
  { background: "#5c6654", hair: "#292520", skin: "#c5a987", dress: "#6d6255", ribbon: "#a36f4a", frame: "#a18a5c" },
  { background: "#666b75", hair: "#352922", skin: "#d0ad8e", dress: "#626975", ribbon: "#a66f58", frame: "#8b7954" }
];
const PORTRAIT_TEXTURES = new Map();

function colorString(color) {
  return `rgb(${color.map((channel) => Math.round(channel)).join(",")})`;
}

function getPortraitTexture(variant) {
  const index = variant % PORTRAIT_PALETTES.length;
  if (PORTRAIT_TEXTURES.has(index)) return PORTRAIT_TEXTURES.get(index);

  const palette = PORTRAIT_PALETTES[index];
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 420;
  const ctx = canvas.getContext("2d");
  const background = ctx.createLinearGradient(0, 0, 0, canvas.height);
  background.addColorStop(0, palette.background);
  background.addColorStop(1, "#b2a17b");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(224,205,158,0.16)";
  ctx.beginPath();
  ctx.ellipse(160, 174, 120, 154, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(35,31,26,0.18)";
  ctx.lineWidth = 2;
  for (const x of [28, 42, 278, 292]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 420);
    ctx.stroke();
  }

  const dress = ctx.createLinearGradient(70, 235, 250, 420);
  dress.addColorStop(0, "#b6a987");
  dress.addColorStop(0.18, palette.dress);
  dress.addColorStop(1, "#292d2d");
  ctx.fillStyle = dress;
  ctx.beginPath();
  ctx.moveTo(48, 420);
  ctx.bezierCurveTo(55, 324, 76, 254, 118, 236);
  ctx.lineTo(202, 236);
  ctx.bezierCurveTo(246, 254, 267, 324, 272, 420);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(224,211,178,0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(102, 283);
  ctx.quadraticCurveTo(160, 302, 218, 283);
  ctx.stroke();
  for (const fold of [-1, 0, 1]) {
    ctx.strokeStyle = `rgba(232,220,186,${fold === 0 ? 0.22 : 0.11})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(160 + fold * 24, 305);
    ctx.quadraticCurveTo(150 + fold * 39, 345, 160 + fold * 55, 418);
    ctx.stroke();
  }

  const neck = ctx.createLinearGradient(140, 200, 190, 258);
  neck.addColorStop(0, "#dfc19b");
  neck.addColorStop(1, "#93765e");
  ctx.fillStyle = neck;
  ctx.fillRect(139, 202, 42, 58);

  const hair = ctx.createLinearGradient(72, 48, 247, 234);
  hair.addColorStop(0, "#171b1a");
  hair.addColorStop(0.55, palette.hair);
  hair.addColorStop(1, "#594438");
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(82, 178);
  ctx.bezierCurveTo(61, 110, 75, 43, 134, 37);
  ctx.bezierCurveTo(191, 20, 248, 67, 241, 130);
  ctx.bezierCurveTo(240, 178, 229, 222, 209, 239);
  ctx.lineTo(190, 201);
  ctx.lineTo(111, 213);
  ctx.closePath();
  ctx.fill();

  for (const side of [-1, 1]) {
    const braidX = 160 + side * 81;
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(braidX, 164, 24, 58, side * -0.16, 0, Math.PI * 2);
    ctx.fill();
    if (index % 2 === 0) {
      ctx.strokeStyle = "rgba(184,151,108,0.42)";
      ctx.lineWidth = 5;
      for (let braid = 0; braid < 4; braid++) {
        ctx.beginPath();
        ctx.moveTo(braidX - 10, 128 + braid * 19);
        ctx.quadraticCurveTo(braidX + side * 12, 137 + braid * 19, braidX + 8, 147 + braid * 19);
        ctx.stroke();
      }
    }
  }

  const face = ctx.createRadialGradient(139, 128, 12, 160, 151, 92);
  face.addColorStop(0, "#e0c49f");
  face.addColorStop(0.76, palette.skin);
  face.addColorStop(1, "#8c7058");
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(160, 147, 56, 75, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(104, 119);
  ctx.bezierCurveTo(98, 65, 123, 46, 159, 47);
  ctx.bezierCurveTo(205, 45, 224, 78, 216, 122);
  ctx.quadraticCurveTo(199, 110, 186, 92);
  ctx.quadraticCurveTo(173, 120, 155, 110);
  ctx.quadraticCurveTo(136, 128, 120, 108);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(68,47,39,0.8)";
  ctx.lineWidth = 4;
  for (const eyeX of [138, 182]) {
    ctx.beginPath();
    ctx.moveTo(eyeX - 11, 144);
    ctx.quadraticCurveTo(eyeX, 137, eyeX + 11, 144);
    ctx.stroke();
    ctx.fillStyle = "#ece0c4";
    ctx.beginPath();
    ctx.ellipse(eyeX, 157, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#352c29";
    ctx.beginPath();
    ctx.ellipse(eyeX, 158, 4.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,244,218,0.9)";
    ctx.beginPath();
    ctx.arc(eyeX + 1.5, 155.5, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(112,78,59,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(160, 159);
  ctx.quadraticCurveTo(153, 180, 161, 183);
  ctx.stroke();
  ctx.fillStyle = "rgba(157,93,76,0.22)";
  ctx.beginPath();
  ctx.ellipse(126, 181, 13, 7, -0.2, 0, Math.PI * 2);
  ctx.ellipse(194, 181, 13, 7, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#714c46";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(148, 199);
  ctx.quadraticCurveTo(160, 204, 172, 199);
  ctx.stroke();
  ctx.strokeStyle = "rgba(241,214,178,0.52)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(151, 204);
  ctx.quadraticCurveTo(160, 207, 169, 204);
  ctx.stroke();

  ctx.fillStyle = "#d4c7a6";
  ctx.beginPath();
  ctx.moveTo(132, 235);
  ctx.lineTo(160, 268);
  ctx.lineTo(188, 235);
  ctx.lineTo(176, 229);
  ctx.lineTo(160, 244);
  ctx.lineTo(144, 229);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = palette.ribbon;
  for (const side of [-1, 1]) {
    const bowX = 160 + side * 82;
    ctx.beginPath();
    ctx.ellipse(bowX - side * 9, 114, 13, 7, side * -0.45, 0, Math.PI * 2);
    ctx.ellipse(bowX + side * 9, 114, 13, 7, side * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bowX, 114, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(242,222,184,0.24)";
  ctx.lineWidth = 1;
  for (let grain = 0; grain < 24; grain++) {
    const x = (grain * 73 + index * 29) % 320;
    const y = (grain * 131 + index * 47) % 420;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + ((grain % 3) + 1), y + 6 + (grain % 7));
    ctx.stroke();
  }

  const vignette = ctx.createRadialGradient(160, 180, 115, 160, 180, 260);
  vignette.addColorStop(0, "rgba(20,18,14,0)");
  vignette.addColorStop(1, "rgba(20,18,14,0.62)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  PORTRAIT_TEXTURES.set(index, canvas);
  return canvas;
}

function environmentAt(x) {
  for (let index = 0; index < ENVIRONMENT_BOUNDARIES.length; index++) {
    const boundary = ENVIRONMENT_BOUNDARIES[index];
    const start = boundary - 1.8;
    const end = boundary + 1.8;
    if (x < start) return ENVIRONMENTS[index];
    if (x < end) {
      const blend = smoothstep((x - start) / (end - start));
      const from = ENVIRONMENTS[index];
      const to = ENVIRONMENTS[index + 1];
      return {
        ceilingTop: from.ceilingTop.map((channel, i) => channel + (to.ceilingTop[i] - channel) * blend),
        ceilingBottom: from.ceilingBottom.map((channel, i) => channel + (to.ceilingBottom[i] - channel) * blend),
        floorTop: from.floorTop.map((channel, i) => channel + (to.floorTop[i] - channel) * blend),
        floorBottom: from.floorBottom.map((channel, i) => channel + (to.floorBottom[i] - channel) * blend),
        wall: from.wall.map((channel, i) => channel + (to.wall[i] - channel) * blend)
      };
    }
  }
  return ENVIRONMENTS[ENVIRONMENTS.length - 1];
}

const ROOM_LIGHT_ROWS = [3, 8, 13, 17.5];
for (const x of [3.5, 8.5, 13.5, 18.5]) {
  for (const z of ROOM_LIGHT_ROWS) ROOM_LIGHTS.push({ x, z });
}
for (const x of [25.5, 30.5, 35.5, 40.5, 45.5, 50]) {
  ROOM_LIGHTS.push({ x, z: 9.5 });
}
for (const x of [54.5, 61.5, 68.5, 75.5]) {
  for (const z of ROOM_LIGHT_ROWS) ROOM_LIGHTS.push({ x, z });
}

function createMap() {
  const map = Array.from({ length: MAP_HEIGHT }, () => Array(MAP_WIDTH).fill("#"));
  const carve = (x, z) => { map[z][x] = "."; };

  const carveRoomBlock = (startX, endX, verticalWalls, horizontalDoors) => {
    for (let z = 1; z <= 18; z++) {
      for (let x = startX; x <= endX; x++) carve(x, z);
    }

    for (const x of verticalWalls) {
      for (let z = 1; z <= 18; z++) {
        if (![3, 8, 9, 13, 17].includes(z)) map[z][x] = "#";
      }
    }

    for (const z of [5, 10, 15]) {
      for (let x = startX; x <= endX; x++) {
        if (!horizontalDoors.includes(x)) map[z][x] = "#";
      }
    }
  };

  carveRoomBlock(1, 20, [6, 11, 16], [3, 9, 14, 19]);
  carveRoomBlock(52, 78, [58, 65, 72], [54, 61, 68, 75]);

  for (let x = 21; x <= 22; x++) {
    carve(x, 8);
    carve(x, 9);
  }
  for (let x = 23; x <= 51; x++) carve(x, 9);
  for (let x = 50; x <= 51; x++) carve(x, 8);
  map[8][51] = "#";
  map[9][51] = "D";

  return map;
}

const MAP = createMap();

export const START_POSITION = { x: 3.2, z: 9.5 };

const FURNITURE_TYPES = [
  { kind: "cabinet", width: 0.72, depth: 0.62, height: 1.5, color: "#625020" },
  { kind: "table", width: 0.92, depth: 0.68, height: 0.84, color: "#755b25" },
  { kind: "chair", width: 0.56, depth: 0.54, height: 1.08, color: "#5e4a20" },
  { kind: "shelf", width: 0.9, depth: 0.44, height: 1.78, color: "#59451d" },
  { kind: "crate", width: 0.68, depth: 0.62, height: 0.62, color: "#574019" },
  { kind: "mattress", width: 1.14, depth: 0.82, height: 0.62, color: "#74602c" }
];

function createFurniture() {
  const furniture = [];
  const setDressing = [
    { kind: "cabinet", x: 5.25, z: 2.45 },
    { kind: "table", x: 8.3, z: 6.8 },
    { kind: "chair", x: 8.3, z: 11.2 },
    { kind: "shelf", x: 15.4, z: 7.4 },
    { kind: "mattress", x: 18, z: 13.5 }
  ];
  for (const placement of setDressing) {
    const type = FURNITURE_TYPES.find((item) => item.kind === placement.kind);
    furniture.push({ ...type, x: placement.x, z: placement.z });
  }

  for (let attempt = 0; attempt < 600 && furniture.length < 12; attempt++) {
    const type = FURNITURE_TYPES[Math.floor(Math.random() * FURNITURE_TYPES.length)];
    const x = 1.6 + Math.random() * 18.8;
    const z = 1.6 + Math.random() * 16.8;
    if (Math.hypot(x - START_POSITION.x, z - START_POSITION.z) < 3.2 || (z > 8.5 && z < 10.5)) continue;
    const cellX = Math.floor(x);
    const cellZ = Math.floor(z);
    const besideWall = MAP[cellZ - 1]?.[cellX] === "#"
      || MAP[cellZ + 1]?.[cellX] === "#"
      || MAP[cellZ]?.[cellX - 1] === "#"
      || MAP[cellZ]?.[cellX + 1] === "#";
    if (!besideWall) continue;

    const corners = [
      [x - type.width / 2, z - type.depth / 2],
      [x + type.width / 2, z - type.depth / 2],
      [x - type.width / 2, z + type.depth / 2],
      [x + type.width / 2, z + type.depth / 2]
    ];
    if (corners.some(([cornerX, cornerZ]) => MAP[Math.floor(cornerZ)]?.[Math.floor(cornerX)] !== ".")) continue;
    if (furniture.some((item) => Math.hypot(item.x - x, item.z - z) < 1.45)) continue;
    furniture.push({ ...type, x, z });
  }
  return furniture;
}

function isFirstRoomFloor(x, z) {
  return x >= 1 && x <= 20 && z >= 1 && z <= 18 && MAP[Math.floor(z)]?.[Math.floor(x)] === ".";
}

function createPhotographs() {
  const candidates = [];
  for (let x = 2; x < 20; x++) {
    for (let z = 2; z < 18; z++) {
      if (MAP[z][x] !== "#") continue;
      if (isFirstRoomFloor(x - 0.01, z + 0.5)) candidates.push({ axis: "x", plane: x - 0.01, along: z + 0.5, x: x - 0.01, z: z + 0.5 });
      if (isFirstRoomFloor(x + 1.01, z + 0.5)) candidates.push({ axis: "x", plane: x + 1.01, along: z + 0.5, x: x + 1.01, z: z + 0.5 });
      if (isFirstRoomFloor(x + 0.5, z - 0.01)) candidates.push({ axis: "z", plane: z - 0.01, along: x + 0.5, x: x + 0.5, z: z - 0.01 });
      if (isFirstRoomFloor(x + 0.5, z + 1.01)) candidates.push({ axis: "z", plane: z + 1.01, along: x + 0.5, x: x + 0.5, z: z + 1.01 });
    }
  }

  const photographs = [];
  while (candidates.length && photographs.length < 6) {
    const index = Math.floor(Math.random() * candidates.length);
    const candidate = candidates.splice(index, 1)[0];
    if (photographs.some((photo) => Math.hypot(photo.x - candidate.x, photo.z - candidate.z) < 2.6)) continue;
    photographs.push({ ...candidate, variant: photographs.length });
  }
  return photographs;
}

function createPuppet() {
  const candidates = [];
  for (let x = 1; x <= 20; x++) {
    for (let z = 1; z <= 18; z++) {
      if (MAP[z][x] !== "." || (z >= 8 && z <= 10)) continue;
      const position = { x: x + 0.5, z: z + 0.5 };
      if (Math.hypot(position.x - START_POSITION.x, position.z - START_POSITION.z) < 4) continue;
      if (FURNITURE.some((item) => (
        Math.abs(position.x - item.x) < item.width / 2 + 0.65
        && Math.abs(position.z - item.z) < item.depth / 2 + 0.65
      ))) continue;
      candidates.push(position);
    }
  }
  if (!candidates.length) throw new Error("Could not place the puppet in the first room.");
  return candidates[Math.floor(Math.random() * candidates.length)];
}

const FURNITURE = createFurniture();
const PHOTOGRAPHS = createPhotographs();
const PUPPET = createPuppet();

export class ExhibitionScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false });
    this.position = { ...START_POSITION };
    this.doorOpen = false;
    this.hasKey = false;
    this.flashlightOn = false;
    this.blackoutStartTime = null;
    this.blackoutEndTime = null;
    this.onBlackout = null;
    this.blackoutZonesTriggered = new Set();
    this.soundLightEvents = [];
    this.lastSoundLightByZone = new Map();
    this.lightStates = [];
    this.cameraYaw = 0;
    this.cameraHorizon = 0;
    this.dpr = 1;
    this.width = 0;
    this.height = 0;
    this.wallDepth = [];
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 1);
    this.width = Math.max(1, Math.floor(rect.width * this.dpr));
    this.height = Math.max(1, Math.floor(rect.height * this.dpr));
    if (this.canvas.width !== this.width || this.canvas.height !== this.height) {
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
    this.wallDepth = new Array(Math.ceil(this.width / 2));
  }

  isWall(x, z) {
    const cellX = Math.floor(x);
    const cellZ = Math.floor(z);
    if (cellZ < 0 || cellZ >= MAP_HEIGHT || cellX < 0 || cellX >= MAP_WIDTH) return true;
    const tile = MAP[cellZ][cellX];
    return tile === "#" || (tile === "D" && !this.doorOpen);
  }

  canOccupy(x, z) {
    return !PLAYER_COLLISION_OFFSETS.some(([offsetX, offsetZ]) => {
      const sampleX = x + offsetX;
      const sampleZ = z + offsetZ;
      return this.isWall(sampleX, sampleZ)
        || FURNITURE.some((item) => Math.abs(sampleX - item.x) < item.width / 2 && Math.abs(sampleZ - item.z) < item.depth / 2)
        || (Math.abs(sampleX - PUPPET.x) < 0.22 && Math.abs(sampleZ - PUPPET.z) < 0.22);
    });
  }

  move(dx, dz) {
    const startX = this.position.x;
    const startZ = this.position.z;
    const nextX = this.position.x + dx;
    if (this.canOccupy(nextX, this.position.z)) {
      this.position.x = nextX;
    }
    const nextZ = this.position.z + dz;
    if (this.canOccupy(this.position.x, nextZ)) {
      this.position.z = nextZ;
    }
    return Math.hypot(this.position.x - startX, this.position.z - startZ);
  }

  toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    return this.flashlightOn;
  }

  onSoundEvent(event) {
    if (event.type === "bass") {
      this.soundLightEvents.push({ ...event, allLights: true });
      return;
    }

    const zoneStart = event.position.x < 22.5 ? 0 : event.position.x < 52 ? 22.5 : 52;
    const zoneEnd = zoneStart === 0 ? 22.5 : zoneStart === 22.5 ? 52 : MAP_WIDTH;
    const localLights = ROOM_LIGHTS.map((light, index) => ({ light, index }))
      .filter(({ light }) => light.x >= zoneStart && light.x < zoneEnd);
    const visibleLights = localLights.filter(({ light }) => this.isSoundLightVisible(light));
    const candidates = visibleLights.length > 1 ? visibleLights : localLights;
    const previousIndex = this.lastSoundLightByZone.get(zoneStart);
    const previousLight = ROOM_LIGHTS[previousIndex];
    const nearbyLights = candidates
      .filter(({ index }) => index !== previousIndex)
      .sort((a, b) => {
        const anchor = previousLight ?? event.position;
        const distanceA = Math.hypot(a.light.x - anchor.x, a.light.z - anchor.z);
        const distanceB = Math.hypot(b.light.x - anchor.x, b.light.z - anchor.z);
        return distanceA - distanceB;
      })
      .slice(0, 3);
    if (!nearbyLights.length) return;
    const target = nearbyLights[Math.floor(Math.random() * nearbyLights.length)];
    this.lastSoundLightByZone.set(zoneStart, target.index);
    this.soundLightEvents.push({ ...event, lightIndex: target.index });
  }

  isSoundLightVisible(light) {
    const projection = this.project(light.x, light.z, this.cameraYaw, this.cameraHorizon, 2.5);
    if (!projection || projection.x < 0 || projection.x > this.width) return false;
    const column = clamp(Math.floor(projection.x / 2), 0, this.wallDepth.length - 1);
    const wallDepth = this.wallDepth[column];
    return !Number.isFinite(wallDepth) || wallDepth >= projection.forward - 0.12;
  }

  update(time) {
    this.soundLightEvents = this.soundLightEvents.filter((event) => time - event.time < 4);
    if (this.blackoutEndTime !== null && time >= this.blackoutEndTime) {
      this.blackoutStartTime = null;
      this.blackoutEndTime = null;
    }
    const zoneIndex = BLACKOUT_ZONES.findIndex((zone, index) => (
      !this.blackoutZonesTriggered.has(index)
      && Math.hypot(this.position.x - zone.x, this.position.z - zone.z) < 0.9
    ));
    if (zoneIndex === -1) return;

    this.blackoutZonesTriggered.add(zoneIndex);
    this.blackoutStartTime = this.onBlackout?.() ?? time;
    this.blackoutEndTime = this.blackoutStartTime + BLACKOUT_DURATION;
  }

  getZone() {
    if (this.position.x < 22.5) return "yellow";
    if (this.position.x < 52) return "hall";
    return "yellowSecond";
  }

  isNearDoor() {
    return !this.doorOpen && Math.hypot(this.position.x - 51.5, this.position.z - 9.5) < 1.5;
  }

  isNearPuppet() {
    return !this.hasKey && Math.hypot(this.position.x - PUPPET.x, this.position.z - PUPPET.z) < 1.5;
  }

  claimKey() {
    if (!this.isNearPuppet()) return false;
    this.hasKey = true;
    return true;
  }

  openDoorIfNear() {
    if (!this.isNearDoor() || !this.hasKey) return false;
    this.doorOpen = true;
    return true;
  }

  render(yaw, pitch, time) {
    const ctx = this.context;
    const w = this.width;
    const h = this.height;
    const horizon = h * (0.48 + pitch * 0.7);
    this.cameraYaw = yaw;
    this.cameraHorizon = horizon;
    const environment = environmentAt(this.position.x);
    this.lightStates = ROOM_LIGHTS.map((light, index) => ({
      ...light,
      ...this.getLightState(index, time)
    }));
    const ceiling = ctx.createLinearGradient(0, 0, 0, horizon);
    const floor = ctx.createLinearGradient(0, horizon, 0, h);

    ceiling.addColorStop(0, colorString(environment.ceilingTop));
    ceiling.addColorStop(1, colorString(environment.ceilingBottom));
    floor.addColorStop(0, colorString(environment.floorTop));
    floor.addColorStop(1, colorString(environment.floorBottom));

    ctx.fillStyle = ceiling;
    ctx.fillRect(0, 0, w, horizon);
    ctx.fillStyle = floor;
    ctx.fillRect(0, horizon, w, h - horizon);
    this.drawFloorDetails(horizon);

    const columnWidth = 2;
    const count = Math.ceil(w / columnWidth);
    const halfFov = FOV / 2;
    const focal = w / (2 * Math.tan(halfFov));
    const playerHeight = 1.58;

    for (let column = 0; column < count; column++) {
      const cameraX = (column / count - 0.5) * 2;
      const rayAngle = yaw + Math.atan(cameraX * Math.tan(halfFov));
      const directionX = Math.cos(rayAngle);
      const directionZ = Math.sin(rayAngle);
      const hit = this.castRay(this.position.x, this.position.z, directionX, directionZ);
      const correctedDistance = Math.max(0.12, hit.distance * Math.cos(rayAngle - yaw));
      this.wallDepth[column] = correctedDistance;

      const scale = focal / correctedDistance;
      const yBottom = horizon + playerHeight * scale;
      const yTop = yBottom - WALL_HEIGHT * scale;
      const falloff = clamp(0.92 - correctedDistance / 24, 0.3, 0.82);
      ctx.fillStyle = this.wallColor(
        hit,
        falloff,
        time,
        correctedDistance,
        this.flashlightIntensity(rayAngle, yaw, correctedDistance)
      );
      ctx.fillRect(column * columnWidth, yTop, columnWidth + 1, yBottom - yTop);

      if (hit.door && hit.texture > 0.76 && hit.texture < 0.83) {
        const doorLight = this.pointLightIntensity(hit.x + 0.5, hit.z + 0.5)
          + this.flashlightIntensity(rayAngle, yaw, correctedDistance);
        ctx.fillStyle = `rgba(213,190,126,${clamp(doorLight, 0, 0.9)})`;
        ctx.fillRect(column * columnWidth, horizon + (playerHeight - 1.05) * scale, Math.max(1, scale * 0.035), Math.max(2, scale * 0.075));
      }

      const paperSeam = hit.texture < 0.012;
      if (paperSeam && correctedDistance < 14) {
        ctx.fillStyle = `rgba(55,47,27,${0.1 * falloff})`;
        ctx.fillRect(column * columnWidth, yTop, columnWidth, yBottom - yTop);
      }
      if (correctedDistance < 2.8) {
        ctx.fillStyle = `rgba(235,218,122,${(1 - correctedDistance / 2.8) * 0.015})`;
        ctx.fillRect(column * columnWidth, horizon, columnWidth, h - horizon);
      }
    }

    this.drawFloorLightPools(yaw, horizon);
    this.drawFlashlightBeam(horizon);
    this.drawFluorescentLights(yaw, horizon);
    this.drawRoomProps(yaw, horizon);
    this.drawOpenDoor(yaw, horizon);
    this.drawBlackout(time);
    this.drawFlashlightHand();
  }

  drawThroughVisibleColumns(minX, maxX, depthAtColumn, draw) {
    const ctx = this.context;
    const columnWidth = 2;
    const first = clamp(Math.floor(minX / columnWidth), 0, this.wallDepth.length - 1);
    const last = clamp(Math.ceil(maxX / columnWidth), 0, this.wallDepth.length - 1);

    ctx.save();
    ctx.beginPath();
    for (let column = first; column <= last; column++) {
      const objectDepth = depthAtColumn(column);
      if (objectDepth !== null && this.wallDepth[column] >= objectDepth - 0.12) {
        ctx.rect(column * columnWidth, 0, columnWidth, this.height);
      }
    }
    ctx.clip();
    draw();
    ctx.restore();
  }

  castRay(originX, originZ, directionX, directionZ) {
    let mapX = Math.floor(originX);
    let mapZ = Math.floor(originZ);
    const deltaX = Math.abs(1 / (directionX || 1e-10));
    const deltaZ = Math.abs(1 / (directionZ || 1e-10));
    const stepX = directionX < 0 ? -1 : 1;
    const stepZ = directionZ < 0 ? -1 : 1;
    let sideX = (directionX < 0 ? originX - mapX : mapX + 1 - originX) * deltaX;
    let sideZ = (directionZ < 0 ? originZ - mapZ : mapZ + 1 - originZ) * deltaZ;
    let side = 0;
    let distance = 0;

    for (let step = 0; step < 70; step++) {
      if (sideX < sideZ) {
        sideX += deltaX;
        mapX += stepX;
        side = 0;
      } else {
        sideZ += deltaZ;
        mapZ += stepZ;
        side = 1;
      }
      distance = side === 0 ? sideX - deltaX : sideZ - deltaZ;
      const tile = MAP[mapZ]?.[mapX];
      const door = tile === "D" && !this.doorOpen;
      if (mapZ < 0 || mapZ >= MAP_HEIGHT || mapX < 0 || mapX >= MAP_WIDTH || tile === "#" || door) {
        const texture = side === 0 ? originZ + distance * directionZ : originX + distance * directionX;
        return {
          distance: Math.max(distance, 0.05),
          side,
          x: mapX,
          z: mapZ,
          texture: texture - Math.floor(texture),
          door
        };
      }
    }

    return { distance: 25, side, x: mapX, z: mapZ, texture: 0 };
  }

  wallColor(hit, falloff, time, distance, flashlightIntensity) {
    if (hit.door) {
      const edge = hit.texture < 0.09 || hit.texture > 0.91;
      const panel = hit.texture > 0.22 && hit.texture < 0.78;
      const base = edge ? [149, 126, 70] : panel ? [91, 77, 48] : [114, 96, 58];
      const localLight = 0.006 + this.pointLightIntensity(hit.x + 0.5, hit.z + 0.5);
      const shade = clamp(falloff * (hit.side ? 0.84 : 1) * localLight + flashlightIntensity, 0, 1.4);
      return colorString(base.map((channel) => channel * shade));
    }

    const room = environmentAt(hit.x).wall;
    const cell = Math.sin(hit.x * 17.13 + hit.z * 41.7) * 0.5 + 0.5;
    const wallpaper = Math.sin(hit.texture * Math.PI * 4 + hit.z * 0.7) * 0.5 + 0.5;
    const stain = Math.sin(hit.texture * Math.PI * 2.2 + cell * 8 + time * 0.025) * 0.5 + 0.5;
    const pattern = 0.9 + wallpaper * 0.1 + stain * 0.09 + cell * 0.04;
    const shade = falloff * (hit.side ? 0.84 : 1);
    const fog = smoothstep(clamp((distance - 6) / 24, 0, 1)) * 0.82;
    const illumination = clamp(
      0.006 + this.pointLightIntensity(hit.x + 0.5, hit.z + 0.5) * 1.1 + flashlightIntensity,
      0,
      1.4
    );
    const fogColor = [1, 1, 0];
    const color = room.map((channel, index) => {
      const shaded = channel * pattern * shade * illumination;
      return shaded + (fogColor[index] - shaded) * fog;
    });
    return colorString(color);
  }

  getLightState(index, time) {
    const events = this.getSoundLightEffects(index, time);

    return {
      brightness: clamp(
        0.012
          + events.high * 0.9
          + events.signal * 1
          + events.bass * 0.988
          + events.halo * 0.4
          + events.spark * 0.16
          + events.click * 0.5,
        0,
        1
      ),
      ...events
    };
  }

  pointLightIntensity(x, z) {
    let intensity = 0;
    for (const light of this.lightStates) {
      const deltaX = x - light.x;
      const deltaZ = z - light.z;
      const distanceSquared = deltaX * deltaX + deltaZ * deltaZ;
      if (distanceSquared > 64) continue;
      intensity += Math.min(1, light.brightness + light.halo * 0.2) * Math.exp(-distanceSquared / 10);
    }
    return clamp(intensity, 0, 1);
  }

  flashlightIntensity(rayAngle, yaw, distance) {
    if (!this.flashlightOn) return 0;
    const angle = Math.atan2(Math.sin(rayAngle - yaw), Math.cos(rayAngle - yaw));
    const beam = clamp(1 - Math.abs(angle) / 0.24, 0, 1);
    return beam * beam * Math.exp(-distance / 12) * 1.4;
  }

  drawFloorDetails(horizon) {
    const ctx = this.context;
    ctx.save();
    ctx.strokeStyle = "rgba(211,174,67,0.025)";
    ctx.lineWidth = Math.max(1, this.dpr);

    for (let index = 1; index <= 8; index++) {
      const progress = index / 8;
      const y = horizon + (this.height - horizon) * progress * progress;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    for (let index = -5; index <= 5; index++) {
      ctx.beginPath();
      ctx.moveTo(this.width / 2, horizon);
      ctx.lineTo(this.width / 2 + index * this.width * 0.17, this.height);
      ctx.stroke();
    }
    ctx.restore();
  }

  project(worldX, worldZ, yaw, horizon, height = 0) {
    const dx = worldX - this.position.x;
    const dz = worldZ - this.position.z;
    const forward = dx * Math.cos(yaw) + dz * Math.sin(yaw);
    const lateral = -dx * Math.sin(yaw) + dz * Math.cos(yaw);
    if (forward < 0.16) return null;
    const focal = this.width / (2 * Math.tan(FOV / 2));
    const viewerHeight = 1.58;
    const worldHeight = height;
    return {
      x: this.width / 2 + lateral * focal / forward,
      y: horizon - (worldHeight - viewerHeight) * focal / forward,
      forward,
      scale: focal / forward
    };
  }

  drawRoomProps(yaw, horizon) {
    const objects = [
      ...FURNITURE.map((item) => ({
        kind: "furniture",
        item,
        projection: this.project(item.x, item.z, yaw, horizon, item.height / 2)
      })),
      ...PHOTOGRAPHS.map((item) => ({
        kind: "photograph",
        item,
        projection: this.project(item.x, item.z, yaw, horizon, 1.8)
      })),
      {
        kind: "puppet",
        item: PUPPET,
        projection: this.project(PUPPET.x, PUPPET.z, yaw, horizon, 0.65)
      }
    ].filter((object) => object.projection)
      .sort((a, b) => b.projection.forward - a.projection.forward);

    for (const object of objects) {
      const illumination = this.objectIllumination(object.item.x, object.item.z, yaw);
      if (object.kind === "furniture") this.drawFurniture(object.item, yaw, horizon, object.projection, illumination);
      else if (object.kind === "photograph") this.drawPhotograph(object.item, yaw, horizon, object.projection, illumination);
      else this.drawPuppet(object.item, yaw, horizon, object.projection, illumination);
    }
  }

  objectIllumination(x, z, yaw) {
    const dx = x - this.position.x;
    const dz = z - this.position.z;
    const distance = Math.hypot(dx, dz);
    const flashlight = this.flashlightIntensity(Math.atan2(dz, dx), yaw, distance);
    return clamp(0.018 + this.pointLightIntensity(x, z) + flashlight, 0, 1);
  }

  drawFurniture(item, yaw, horizon, projection, illumination) {
    const ctx = this.context;
    const base = this.project(item.x, item.z, yaw, horizon, 0);
    const top = this.project(item.x, item.z, yaw, horizon, item.height);
    if (!base || !top) return;

    const width = item.width * base.scale;
    const depth = item.depth * base.scale * 0.4;
    const left = base.x - width / 2;
    const right = left + width;
    const topY = top.y;
    const height = base.y - topY;

    this.drawThroughVisibleColumns(left - depth, right + depth, () => projection.forward, () => {
      ctx.save();
      ctx.globalAlpha = clamp(illumination * (1 - projection.forward / 36), 0.025, 0.96);
      ctx.fillStyle = "rgba(0,0,0,0.62)";
      ctx.beginPath();
      ctx.ellipse(base.x + depth * 0.24, base.y + depth * 0.12, width * 0.58, Math.max(1, depth * 0.28), 0, 0, Math.PI * 2);
      ctx.fill();

      const sideShade = ctx.createLinearGradient(right, topY, right + depth, base.y);
      sideShade.addColorStop(0, "#61533a");
      sideShade.addColorStop(1, "#211c14");
      ctx.fillStyle = sideShade;
      ctx.beginPath();
      ctx.moveTo(right, topY);
      ctx.lineTo(right + depth, topY + depth * 0.3);
      ctx.lineTo(right + depth, base.y + depth * 0.18);
      ctx.lineTo(right, base.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = item.color;
      ctx.fillRect(left, topY, width, height);
      const frontShade = ctx.createLinearGradient(left, topY, right, base.y);
      frontShade.addColorStop(0, "rgba(235,211,157,0.2)");
      frontShade.addColorStop(0.42, "rgba(116,88,43,0.04)");
      frontShade.addColorStop(1, "rgba(12,10,7,0.46)");
      ctx.fillStyle = frontShade;
      ctx.fillRect(left, topY, width, height);

      if (item.kind !== "mattress") {
        const grainSeed = Math.abs(Math.sin(item.x * 17.3 + item.z * 31.7));
        ctx.save();
        ctx.beginPath();
        ctx.rect(left, topY, width, height);
        ctx.clip();
        for (let grain = 0; grain < 6; grain++) {
          const grainY = topY + height * (0.08 + ((grainSeed + grain * 0.157) % 0.84));
          ctx.strokeStyle = grain % 2 ? "rgba(19,14,8,0.24)" : "rgba(237,201,125,0.18)";
          ctx.lineWidth = Math.max(0.7, this.dpr);
          ctx.beginPath();
          ctx.moveTo(left, grainY);
          ctx.quadraticCurveTo(left + width * 0.48, grainY + height * 0.018, right, grainY - height * 0.012);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.strokeStyle = "rgba(20,15,9,0.72)";
      ctx.lineWidth = Math.max(1, this.dpr);
      ctx.strokeRect(left, topY, width, height);
      ctx.strokeStyle = "rgba(236,210,153,0.3)";
      ctx.beginPath();
      ctx.moveTo(left + this.dpr, base.y - this.dpr);
      ctx.lineTo(left + this.dpr, topY + this.dpr);
      ctx.lineTo(right - this.dpr, topY + this.dpr);
      ctx.stroke();

      ctx.fillStyle = "rgba(207,187,131,0.38)";
      ctx.beginPath();
      ctx.moveTo(left, topY);
      ctx.lineTo(left + depth, topY - depth * 0.25);
      ctx.lineTo(right + depth, topY + depth * 0.3);
      ctx.lineTo(right, topY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(245,221,167,0.28)";
      ctx.lineWidth = Math.max(1, this.dpr);
      ctx.beginPath();
      ctx.moveTo(left + depth * 0.04, topY);
      ctx.lineTo(left + depth, topY - depth * 0.25);
      ctx.lineTo(right + depth, topY + depth * 0.3);
      ctx.stroke();

      if (item.kind === "cabinet") {
        ctx.strokeStyle = "rgba(34,26,10,0.82)";
        ctx.lineWidth = Math.max(1, this.dpr);
        ctx.strokeRect(left + width * 0.06, topY + height * 0.045, width * 0.88, height * 0.22);
        ctx.strokeRect(left + width * 0.06, topY + height * 0.34, width * 0.88, height * 0.24);
        ctx.strokeRect(left + width * 0.06, topY + height * 0.66, width * 0.88, height * 0.29);
        for (const fraction of [0.28, 0.62]) {
          ctx.beginPath();
          ctx.moveTo(left + width * 0.08, topY + height * fraction);
          ctx.lineTo(right - width * 0.08, topY + height * fraction);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(left + width * 0.5, topY + height * 0.08);
        ctx.lineTo(left + width * 0.5, topY + height * 0.91);
        ctx.stroke();
        ctx.fillStyle = "#b69a48";
        for (const fraction of [0.45, 0.79]) {
          ctx.fillRect(left + width * 0.43, topY + height * fraction, Math.max(1, width * 0.055), Math.max(1, height * 0.035));
          ctx.fillRect(left + width * 0.52, topY + height * fraction, Math.max(1, width * 0.055), Math.max(1, height * 0.035));
          ctx.fillStyle = "rgba(246,219,154,0.62)";
          ctx.fillRect(left + width * 0.435, topY + height * fraction, Math.max(1, width * 0.025), Math.max(1, height * 0.018));
          ctx.fillRect(left + width * 0.525, topY + height * fraction, Math.max(1, width * 0.025), Math.max(1, height * 0.018));
          ctx.fillStyle = "#b69a48";
        }
        ctx.fillStyle = "rgba(222,198,145,0.52)";
        ctx.fillRect(left + width * 0.08, topY + height * 0.06, width * 0.84, Math.max(1, height * 0.008));
      } else if (item.kind === "table") {
        const legWidth = Math.max(1, width * 0.09);
        const legHeight = height * 0.82;
        ctx.fillStyle = "#382b12";
        for (const x of [left + width * 0.12, right - width * 0.12 - legWidth]) {
          ctx.fillRect(x, topY + height * 0.15, legWidth, legHeight);
          ctx.fillStyle = "rgba(206,168,75,0.36)";
          ctx.fillRect(x + legWidth * 0.35, topY + height * 0.18, Math.max(1, legWidth * 0.2), legHeight * 0.88);
          ctx.fillStyle = "#382b12";
        }
        ctx.fillStyle = "#33290f";
        ctx.fillRect(left + width * 0.18, topY - height * 0.045, width * 0.28, height * 0.055);
        ctx.fillStyle = "#aa8a3d";
        ctx.fillRect(left + width * 0.2, topY - height * 0.035, width * 0.24, Math.max(1, height * 0.012));
        ctx.fillStyle = "#433512";
        ctx.beginPath();
        ctx.ellipse(right - width * 0.25, topY - height * 0.04, width * 0.055, height * 0.035, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === "chair") {
        const seatY = topY + height * 0.57;
        ctx.fillStyle = "#382b12";
        ctx.fillRect(left + width * 0.08, topY, width * 0.84, height * 0.54);
        ctx.fillStyle = "rgba(213,176,77,0.38)";
        ctx.fillRect(left + width * 0.15, topY + height * 0.08, width * 0.7, Math.max(1, height * 0.025));
        ctx.fillStyle = item.color;
        ctx.fillRect(left, seatY, width, height * 0.11);
        ctx.fillStyle = "#382b12";
        ctx.fillRect(left + width * 0.12, seatY + height * 0.1, Math.max(1, width * 0.09), height * 0.34);
        ctx.fillRect(right - width * 0.21, seatY + height * 0.1, Math.max(1, width * 0.09), height * 0.34);
        ctx.strokeStyle = "rgba(203,166,72,0.58)";
        ctx.lineWidth = Math.max(1, this.dpr);
        ctx.beginPath();
        ctx.moveTo(left + width * 0.18, seatY + height * 0.03);
        ctx.lineTo(right - width * 0.18, seatY + height * 0.03);
        ctx.stroke();
        for (const slat of [0.24, 0.43]) {
          ctx.strokeStyle = "rgba(20,15,9,0.64)";
          ctx.beginPath();
          ctx.moveTo(left + width * 0.19, topY + height * slat);
          ctx.lineTo(right - width * 0.19, topY + height * slat);
          ctx.stroke();
          ctx.strokeStyle = "rgba(224,195,132,0.35)";
          ctx.beginPath();
          ctx.moveTo(left + width * 0.22, topY + height * slat + this.dpr);
          ctx.lineTo(right - width * 0.22, topY + height * slat + this.dpr);
          ctx.stroke();
        }
      } else if (item.kind === "shelf") {
        ctx.fillStyle = "#35290f";
        const bookColors = ["#6e5430", "#4d5545", "#765e48", "#8a764e", "#47504b", "#776848"];
        for (const [shelfIndex, fraction] of [0.32, 0.59, 0.84].entries()) {
          const shelfY = topY + height * fraction;
          ctx.fillStyle = "#2a2115";
          ctx.fillRect(left + width * 0.06, shelfY, width * 0.88, Math.max(1, height * 0.042));
          ctx.fillStyle = "rgba(218,184,111,0.48)";
          ctx.fillRect(left + width * 0.07, shelfY, width * 0.86, Math.max(1, height * 0.012));
          let bookX = left + width * 0.11;
          let bookIndex = 0;
          while (bookX < right - width * 0.1) {
            const variation = (bookIndex * 17 + Math.round(item.x * 9) + shelfIndex * 11) % 5;
            const bookWidth = width * (0.075 + variation * 0.012);
            const bookHeight = height * (0.1 + ((bookIndex * 7 + shelfIndex * 3) % 6) * 0.018);
            const bookTop = shelfY - bookHeight;
            ctx.fillStyle = bookColors[(bookIndex + shelfIndex + Math.round(item.z)) % bookColors.length];
            ctx.fillRect(bookX, bookTop, bookWidth, bookHeight);
            ctx.fillStyle = "rgba(230,205,151,0.3)";
            ctx.fillRect(bookX + bookWidth * 0.16, bookTop, Math.max(1, bookWidth * 0.1), bookHeight);
            ctx.fillStyle = "rgba(27,21,14,0.6)";
            ctx.fillRect(bookX + bookWidth * 0.1, bookTop + bookHeight * 0.16, bookWidth * 0.8, Math.max(1, height * 0.009));
            ctx.fillRect(bookX + bookWidth * 0.1, bookTop + bookHeight * 0.78, bookWidth * 0.8, Math.max(1, height * 0.009));
            bookX += bookWidth + width * 0.018;
            bookIndex++;
          }
        }
        ctx.strokeStyle = "rgba(25,19,8,0.85)";
        ctx.lineWidth = Math.max(1, this.dpr);
        ctx.strokeRect(left + width * 0.06, topY, width * 0.88, height);
      } else if (item.kind === "crate") {
        ctx.strokeStyle = "rgba(32,23,8,0.9)";
        ctx.lineWidth = Math.max(1, width * 0.045);
        ctx.beginPath();
        ctx.moveTo(left + width * 0.1, topY + height * 0.08);
        ctx.lineTo(right - width * 0.1, base.y - height * 0.08);
        ctx.moveTo(right - width * 0.1, topY + height * 0.08);
        ctx.lineTo(left + width * 0.1, base.y - height * 0.08);
        ctx.stroke();
        ctx.strokeStyle = "rgba(208,170,75,0.52)";
        ctx.lineWidth = Math.max(1, this.dpr);
        ctx.strokeRect(left + width * 0.04, topY + height * 0.05, width * 0.92, height * 0.88);
      } else {
        const pillow = ctx.createLinearGradient(left, topY, right, topY + height * 0.25);
        pillow.addColorStop(0, "#c8b78f");
        pillow.addColorStop(0.55, "#91805b");
        pillow.addColorStop(1, "#4b402a");
        ctx.fillStyle = pillow;
        ctx.beginPath();
        ctx.roundRect(left + width * 0.1, topY + height * 0.07, width * 0.8, height * 0.17, Math.max(2, width * 0.04));
        ctx.fill();
        ctx.strokeStyle = "rgba(238,220,178,0.42)";
        ctx.lineWidth = Math.max(1, this.dpr);
        ctx.stroke();
        ctx.fillStyle = "#493b1a";
        ctx.fillRect(left + width * 0.04, topY + height * 0.27, width * 0.92, height * 0.055);
        ctx.strokeStyle = "rgba(220,193,137,0.34)";
        ctx.beginPath();
        ctx.moveTo(left + width * 0.08, topY + height * 0.34);
        ctx.lineTo(right - width * 0.08, topY + height * 0.34);
        ctx.stroke();
        for (let seam = 1; seam <= 3; seam++) {
          const seamX = left + width * seam * 0.24;
          ctx.strokeStyle = "rgba(203,175,105,0.45)";
          ctx.beginPath();
          ctx.moveTo(seamX, topY + height * 0.4);
          ctx.lineTo(seamX + width * 0.04, base.y - height * 0.06);
          ctx.stroke();
          for (let stitch = 0; stitch < 4; stitch++) {
            ctx.fillStyle = "rgba(231,211,165,0.48)";
            ctx.fillRect(seamX + width * 0.012, topY + height * (0.47 + stitch * 0.105), Math.max(1, width * 0.018), Math.max(1, height * 0.009));
          }
        }
        ctx.fillStyle = "#3b2e13";
        ctx.fillRect(left + width * 0.08, base.y - height * 0.08, width * 0.16, height * 0.08);
        ctx.fillRect(right - width * 0.24, base.y - height * 0.08, width * 0.16, height * 0.08);
      }
      ctx.restore();
    });
  }

  drawPhotograph(item, yaw, horizon, projection, illumination) {
    const ctx = this.context;
    const width = 0.62;
    const bottom = 1.32;
    const top = 2.24;
    const corners = item.axis === "x"
      ? [
        [item.plane, item.along - width / 2, bottom],
        [item.plane, item.along + width / 2, bottom],
        [item.plane, item.along + width / 2, top],
        [item.plane, item.along - width / 2, top]
      ]
      : [
        [item.along - width / 2, item.plane, bottom],
        [item.along + width / 2, item.plane, bottom],
        [item.along + width / 2, item.plane, top],
        [item.along - width / 2, item.plane, top]
      ];
    const points = corners.map(([x, z, height]) => this.project(x, z, yaw, horizon, height));
    if (!points.every(Boolean)) return;

    const minX = Math.min(...points.map((point) => point.x));
    const maxX = Math.max(...points.map((point) => point.x));
    const centerX = points.reduce((sum, point) => sum + point.x, 0) / points.length;
    const centerY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
    const inset = (factor) => points.map((point) => ({
      x: centerX + (point.x - centerX) * factor,
      y: centerY + (point.y - centerY) * factor
    }));
    const frameRim = inset(0.92);
    const mat = inset(0.84);
    const inner = inset(0.76);
    const palette = PORTRAIT_PALETTES[item.variant % PORTRAIT_PALETTES.length];

    this.drawThroughVisibleColumns(minX - 1, maxX + 1, () => projection.forward, () => {
      ctx.save();
      ctx.globalAlpha = clamp(illumination * (1 - projection.forward / 32), 0.025, 0.96);
      const shadow = points.map((point) => ({ x: point.x + this.dpr * 2, y: point.y + this.dpr * 3 }));
      this.drawPolygon(shadow, "rgba(10,9,7,0.72)");
      this.drawPolygon(points, palette.frame);
      this.drawPolygon(frameRim, "rgba(34,29,21,0.92)");
      this.drawPolygon(mat, "#c2b28f");

      const imageLeft = Math.min(...inner.map((point) => point.x));
      const imageRight = Math.max(...inner.map((point) => point.x));
      const imageTop = Math.min(...inner.map((point) => point.y));
      const imageBottom = Math.max(...inner.map((point) => point.y));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(inner[0].x, inner[0].y);
      for (const point of inner.slice(1)) ctx.lineTo(point.x, point.y);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(getPortraitTexture(item.variant), imageLeft, imageTop, imageRight - imageLeft, imageBottom - imageTop);
      ctx.fillStyle = "rgba(194,157,91,0.12)";
      ctx.fillRect(imageLeft, imageTop, imageRight - imageLeft, imageBottom - imageTop);
      const reflection = ctx.createLinearGradient(imageLeft, imageTop, imageRight, imageBottom);
      reflection.addColorStop(0, "rgba(255,244,204,0.18)");
      reflection.addColorStop(0.38, "rgba(255,244,204,0.035)");
      reflection.addColorStop(1, "rgba(255,244,204,0)");
      ctx.fillStyle = reflection;
      ctx.fillRect(imageLeft, imageTop, imageRight - imageLeft, imageBottom - imageTop);
      ctx.restore();

      ctx.strokeStyle = "rgba(241,222,175,0.7)";
      ctx.lineWidth = Math.max(1, this.dpr);
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      ctx.lineTo(points[3].x, points[3].y);
      ctx.lineTo(points[2].x, points[2].y);
      ctx.stroke();
      ctx.strokeStyle = "rgba(20,17,13,0.8)";
      ctx.beginPath();
      ctx.moveTo(points[1].x, points[1].y);
      ctx.lineTo(points[2].x, points[2].y);
      ctx.stroke();
      ctx.restore();
    });
  }

  drawPolygon(points, color) {
    const ctx = this.context;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.closePath();
    ctx.fill();
  }

  drawPuppet(item, yaw, horizon, projection, illumination) {
    const ctx = this.context;
    const base = this.project(item.x, item.z, yaw, horizon, 0);
    const crown = this.project(item.x, item.z, yaw, horizon, 1.2);
    if (!base || !crown) return;

    const scale = base.scale;
    const width = 0.58 * scale;
    const height = base.y - crown.y;
    const left = base.x - width / 2;
    const right = base.x + width / 2;
    this.drawThroughVisibleColumns(left - width * 0.2, right + width * 0.2, () => projection.forward, () => {
      ctx.save();
      ctx.globalAlpha = clamp(illumination * (1 - projection.forward / 36), 0.025, 1);

      const skin = ctx.createLinearGradient(left, crown.y, right, base.y);
      skin.addColorStop(0, "#d4b68c");
      skin.addColorStop(0.55, "#a98663");
      skin.addColorStop(1, "#594633");
      const hair = ctx.createLinearGradient(left, crown.y, right, crown.y + height * 0.38);
      hair.addColorStop(0, "#201d1a");
      hair.addColorStop(0.55, "#47352b");
      hair.addColorStop(1, "#211d19");
      const dress = ctx.createLinearGradient(left, crown.y + height * 0.42, right, base.y);
      dress.addColorStop(0, "#877557");
      dress.addColorStop(0.5, "#554a3b");
      dress.addColorStop(1, "#29251f");

      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.beginPath();
      ctx.ellipse(base.x, base.y + width * 0.055, width * 0.42, Math.max(1, width * 0.11), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#4a3e30";
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1, width * 0.055);
      ctx.beginPath();
      ctx.moveTo(base.x - width * 0.13, base.y - height * 0.16);
      ctx.lineTo(base.x - width * 0.15, base.y - height * 0.025);
      ctx.moveTo(base.x + width * 0.12, base.y - height * 0.16);
      ctx.lineTo(base.x + width * 0.16, base.y - height * 0.025);
      ctx.stroke();

      ctx.fillStyle = "#332b25";
      ctx.beginPath();
      ctx.ellipse(base.x - width * 0.15, base.y - height * 0.025, width * 0.11, height * 0.035, -0.08, 0, Math.PI * 2);
      ctx.ellipse(base.x + width * 0.15, base.y - height * 0.025, width * 0.11, height * 0.035, 0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = skin;
      ctx.lineWidth = Math.max(1, width * 0.085);
      ctx.beginPath();
      ctx.moveTo(base.x - width * 0.3, base.y - height * 0.51);
      ctx.quadraticCurveTo(base.x - width * 0.42, base.y - height * 0.4, base.x - width * 0.34, base.y - height * 0.28);
      ctx.moveTo(base.x + width * 0.3, base.y - height * 0.51);
      ctx.quadraticCurveTo(base.x + width * 0.42, base.y - height * 0.4, base.x + width * 0.34, base.y - height * 0.28);
      ctx.stroke();
      ctx.fillStyle = "#705d46";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(base.x + side * width * 0.34, base.y - height * 0.27, width * 0.055, height * 0.035, side * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = dress;
      ctx.beginPath();
      ctx.moveTo(base.x - width * 0.21, base.y - height * 0.58);
      ctx.quadraticCurveTo(base.x - width * 0.38, base.y - height * 0.5, base.x - width * 0.39, base.y - height * 0.35);
      ctx.lineTo(base.x - width * 0.49, base.y - height * 0.13);
      ctx.quadraticCurveTo(base.x, base.y - height * 0.035, base.x + width * 0.49, base.y - height * 0.13);
      ctx.lineTo(base.x + width * 0.39, base.y - height * 0.35);
      ctx.quadraticCurveTo(base.x + width * 0.38, base.y - height * 0.5, base.x + width * 0.21, base.y - height * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(220,194,145,0.36)";
      ctx.lineWidth = Math.max(1, width * 0.018);
      ctx.beginPath();
      ctx.moveTo(base.x - width * 0.44, base.y - height * 0.13);
      ctx.quadraticCurveTo(base.x, base.y - height * 0.055, base.x + width * 0.44, base.y - height * 0.13);
      ctx.stroke();
      for (const fold of [-1, 0, 1]) {
        ctx.strokeStyle = fold === 0 ? "rgba(231,210,169,0.24)" : "rgba(24,21,17,0.35)";
        ctx.beginPath();
        ctx.moveTo(base.x + fold * width * 0.13, base.y - height * 0.48);
        ctx.quadraticCurveTo(base.x + fold * width * 0.18, base.y - height * 0.32, base.x + fold * width * 0.27, base.y - height * 0.12);
        ctx.stroke();
      }

      ctx.fillStyle = skin;
      ctx.fillRect(base.x - width * 0.075, base.y - height * 0.6, width * 0.15, height * 0.13);
      ctx.fillStyle = "rgba(216,194,154,0.78)";
      ctx.beginPath();
      ctx.moveTo(base.x - width * 0.16, base.y - height * 0.55);
      ctx.lineTo(base.x, base.y - height * 0.43);
      ctx.lineTo(base.x + width * 0.16, base.y - height * 0.55);
      ctx.lineTo(base.x + width * 0.1, base.y - height * 0.6);
      ctx.lineTo(base.x, base.y - height * 0.52);
      ctx.lineTo(base.x - width * 0.1, base.y - height * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#a5844e";
      ctx.beginPath();
      ctx.arc(base.x, base.y - height * 0.45, Math.max(1, width * 0.026), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.ellipse(base.x - width * 0.32, crown.y + height * 0.19, width * 0.105, height * 0.15, -0.12, 0, Math.PI * 2);
      ctx.ellipse(base.x + width * 0.32, crown.y + height * 0.19, width * 0.105, height * 0.15, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(base.x, crown.y + height * 0.16, width * 0.33, height * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const side of [-1, 1]) {
        ctx.strokeStyle = "rgba(178,143,100,0.42)";
        ctx.lineWidth = Math.max(1, width * 0.018);
        ctx.beginPath();
        ctx.moveTo(base.x + side * width * 0.3, crown.y + height * 0.16);
        ctx.quadraticCurveTo(base.x + side * width * 0.42, crown.y + height * 0.27, base.x + side * width * 0.3, crown.y + height * 0.36);
        ctx.stroke();
      }

      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.ellipse(base.x - width * 0.29, crown.y + height * 0.22, width * 0.065, height * 0.055, 0, 0, Math.PI * 2);
      ctx.ellipse(base.x + width * 0.29, crown.y + height * 0.22, width * 0.065, height * 0.055, 0, 0, Math.PI * 2);
      ctx.fill();
      const face = ctx.createRadialGradient(base.x - width * 0.06, crown.y + height * 0.12, 1, base.x, crown.y + height * 0.2, width * 0.32);
      face.addColorStop(0, "#e5c9a0");
      face.addColorStop(1, "#8c7057");
      ctx.fillStyle = face;
      ctx.beginPath();
      ctx.ellipse(base.x, crown.y + height * 0.2, width * 0.255, height * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.moveTo(base.x - width * 0.29, crown.y + height * 0.17);
      ctx.quadraticCurveTo(base.x - width * 0.3, crown.y - height * 0.005, base.x - width * 0.08, crown.y + height * 0.035);
      ctx.quadraticCurveTo(base.x + width * 0.01, crown.y + height * 0.09, base.x + width * 0.11, crown.y + height * 0.035);
      ctx.quadraticCurveTo(base.x + width * 0.3, crown.y + height * 0.04, base.x + width * 0.29, crown.y + height * 0.17);
      ctx.quadraticCurveTo(base.x + width * 0.15, crown.y + height * 0.12, base.x + width * 0.08, crown.y + height * 0.15);
      ctx.quadraticCurveTo(base.x - width * 0.08, crown.y + height * 0.11, base.x - width * 0.17, crown.y + height * 0.16);
      ctx.closePath();
      ctx.fill();

      const eyeY = crown.y + height * 0.2;
      for (const side of [-1, 1]) {
        const eyeX = base.x + side * width * 0.105;
        ctx.strokeStyle = "rgba(42,32,27,0.9)";
        ctx.lineWidth = Math.max(1, width * 0.018);
        ctx.beginPath();
        ctx.moveTo(eyeX - width * 0.055, eyeY - height * 0.026);
        ctx.quadraticCurveTo(eyeX, eyeY - height * 0.052, eyeX + width * 0.055, eyeY - height * 0.026);
        ctx.stroke();
        ctx.fillStyle = "#e0d1b3";
        ctx.beginPath();
        ctx.ellipse(eyeX, eyeY, width * 0.048, height * 0.026, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#272321";
        ctx.beginPath();
        ctx.ellipse(eyeX, eyeY + height * 0.004, width * 0.021, height * 0.024, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,244,218,0.88)";
        ctx.beginPath();
        ctx.arc(eyeX - width * 0.006, eyeY - height * 0.008, Math.max(1, width * 0.008), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = "rgba(88,63,48,0.72)";
      ctx.lineWidth = Math.max(1, width * 0.014);
      ctx.beginPath();
      ctx.moveTo(base.x, eyeY + height * 0.02);
      ctx.quadraticCurveTo(base.x - width * 0.025, eyeY + height * 0.06, base.x + width * 0.015, eyeY + height * 0.07);
      ctx.stroke();
      ctx.fillStyle = "rgba(126,65,57,0.84)";
      ctx.beginPath();
      ctx.ellipse(base.x, eyeY + height * 0.105, width * 0.045, height * 0.014, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(237,205,158,0.42)";
      ctx.beginPath();
      ctx.moveTo(base.x - width * 0.045, eyeY + height * 0.108);
      ctx.quadraticCurveTo(base.x, eyeY + height * 0.12, base.x + width * 0.045, eyeY + height * 0.108);
      ctx.stroke();

      for (const side of [-1, 1]) {
        const bowX = base.x + side * width * 0.33;
        const bowY = crown.y + height * 0.105;
        ctx.fillStyle = "#9c6c54";
        ctx.beginPath();
        ctx.ellipse(bowX - side * width * 0.035, bowY, width * 0.055, height * 0.025, side * -0.4, 0, Math.PI * 2);
        ctx.ellipse(bowX + side * width * 0.035, bowY, width * 0.055, height * 0.025, side * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d1b281";
        ctx.beginPath();
        ctx.arc(bowX, bowY, Math.max(1, width * 0.018), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = "rgba(231,211,169,0.52)";
      ctx.lineWidth = Math.max(1, width * 0.012);
      ctx.beginPath();
      ctx.moveTo(base.x - width * 0.22, base.y - height * 0.18);
      ctx.lineTo(base.x + width * 0.22, base.y - height * 0.18);
      ctx.stroke();
      for (let stitch = -2; stitch <= 2; stitch++) {
        ctx.fillStyle = "rgba(214,190,143,0.78)";
        ctx.beginPath();
        ctx.arc(base.x + stitch * width * 0.065, base.y - height * 0.36, Math.max(0.6, width * 0.009), 0, Math.PI * 2);
        ctx.fill();
      }

      if (!this.hasKey) {
        const keyX = base.x + width * 0.36;
        const keyY = base.y - height * 0.29;
        ctx.strokeStyle = "#e4c46c";
        ctx.lineWidth = Math.max(1, width * 0.025);
        ctx.beginPath();
        ctx.arc(keyX, keyY, Math.max(2, width * 0.06), 0, Math.PI * 2);
        ctx.moveTo(keyX, keyY + width * 0.06);
        ctx.lineTo(keyX + width * 0.11, keyY + width * 0.17);
        ctx.lineTo(keyX + width * 0.07, keyY + width * 0.21);
        ctx.moveTo(keyX + width * 0.095, keyY + width * 0.155);
        ctx.lineTo(keyX + width * 0.135, keyY + width * 0.115);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  drawFloorLightPools(yaw, horizon) {
    const ctx = this.context;
    for (const light of this.lightStates) {
      if (light.brightness < 0.04) continue;
      const projection = this.project(light.x, light.z, yaw, horizon, 0);
      if (!projection || projection.y < horizon || projection.y > this.height) continue;

      const radius = clamp(projection.scale * 1.8, 5, this.width * 0.3);
      this.drawThroughVisibleColumns(
        projection.x - radius,
        projection.x + radius,
        () => projection.forward,
        () => {
          ctx.save();
          ctx.translate(projection.x, projection.y);
          ctx.scale(1, 0.24);
          const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
          pool.addColorStop(0, `rgba(255,199,76,${light.brightness * (0.18 + light.bass * 0.3)})`);
          pool.addColorStop(0.48, `rgba(238,174,54,${light.brightness * (0.08 + light.bass * 0.12)})`);
          pool.addColorStop(1, "rgba(224,156,40,0)");
          ctx.fillStyle = pool;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      );
    }
  }

  drawFlashlightBeam(horizon) {
    if (!this.flashlightOn) return;
    const ctx = this.context;
    const center = this.width / 2;
    const beam = ctx.createLinearGradient(0, this.height * 0.94, 0, horizon);
    beam.addColorStop(0, "rgba(255,230,164,0.015)");
    beam.addColorStop(0.55, "rgba(255,230,164,0.055)");
    beam.addColorStop(1, "rgba(255,241,198,0.14)");
    ctx.save();
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(center - this.width * 0.035, this.height * 0.94);
    ctx.lineTo(center - this.width * 0.24, horizon);
    ctx.lineTo(center + this.width * 0.24, horizon);
    ctx.lineTo(center + this.width * 0.035, this.height * 0.94);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawFluorescentLights(yaw, horizon) {
    const ctx = this.context;
    for (const light of this.lightStates) {
      const projection = this.project(light.x, light.z, yaw, horizon, 2.5);
      if (!projection || projection.x < -this.width * 0.2 || projection.x > this.width * 1.2) continue;

      const flicker = light.brightness;
      const width = clamp(projection.scale * 0.72, 3, this.width * 0.36);
      const height = clamp(projection.scale * 0.1, 1, this.height * 0.045);
      const glowRadius = width * (1.8 + light.halo * 1.1 + light.signal * 0.35);
      this.drawThroughVisibleColumns(
        projection.x - glowRadius,
        projection.x + glowRadius,
        () => projection.forward,
        () => {
          const glow = ctx.createRadialGradient(projection.x, projection.y, 0, projection.x, projection.y, glowRadius);
          glow.addColorStop(0, `rgba(255,235,151,${Math.min(1, flicker * (0.28 + light.halo * 0.5 + light.signal * 0.3))})`);
          glow.addColorStop(1, "rgba(246,219,119,0)");
          ctx.fillStyle = glow;
          ctx.fillRect(projection.x - glowRadius, projection.y - glowRadius * 0.55, glowRadius * 2, glowRadius * 1.1);
          ctx.fillStyle = `rgba(255,244,189,${flicker})`;
          ctx.fillRect(projection.x - width / 2, projection.y - height / 2, width, height);
          ctx.fillStyle = `rgba(91,79,42,${0.65 * flicker})`;
          ctx.fillRect(projection.x - width / 2, projection.y + height * 0.55, width, Math.max(1, height * 0.16));
        }
      );
    }
  }

  getSoundLightEffects(lightIndex, time) {
    const effects = { high: 0, signal: 0, bass: 0, halo: 0, spark: 0, click: 0 };
    for (const event of this.soundLightEvents) {
      if ((!event.allLights && event.lightIndex !== lightIndex) || event.strength <= 0) continue;
      const age = time - event.time;
      if (age < 0) continue;
      const envelopeTime = age + event.envelopeOffset;
      const envelopeDuration = event.envelope?.reduce((total, [, duration]) => total + duration, 0) ?? 0;
      const envelopeLevel = event.lightDecay > 0
        ? Math.exp(-age / event.lightDecay)
        : event.envelope
          ? this.getEnvelopeLevel(event.envelope, envelopeTime)
          : Math.exp(-age / 0.045);
      const tailLevel = event.tail > 0 && envelopeTime > envelopeDuration
        ? Math.exp(-(envelopeTime - envelopeDuration) / event.tail)
        : 0;
      const effect = Math.max(envelopeLevel, tailLevel) * event.strength;
      effects[event.channel === "reverb" ? "halo" : event.channel] = Math.max(
        effects[event.channel === "reverb" ? "halo" : event.channel],
        effect
      );
    }
    return effects;
  }

  getEnvelopeLevel(stages, time) {
    let previousLevel = 0;
    let elapsed = 0;
    for (const [level, duration] of stages) {
      const stageEnd = elapsed + duration;
      if (time < stageEnd) {
        const progress = clamp((time - elapsed) / duration, 0, 1);
        return previousLevel + (level - previousLevel) * progress;
      }
      elapsed = stageEnd;
      previousLevel = level;
    }
    return previousLevel;
  }

  drawOpenDoor(yaw, horizon) {
    if (!this.doorOpen) return;
    const points = [
      this.project(51, 9.04, yaw, horizon, 0),
      this.project(51.65, 9.04, yaw, horizon, 0),
      this.project(51.65, 9.04, yaw, horizon, 2.55),
      this.project(51, 9.04, yaw, horizon, 2.55)
    ];
    if (!points.every(Boolean)) return;
    const center = this.project(51.32, 9.04, yaw, horizon, 1.25);
    if (!center) return;
    const minX = Math.min(...points.map((point) => point.x));
    const maxX = Math.max(...points.map((point) => point.x));

    this.drawThroughVisibleColumns(minX - 1, maxX + 1, () => center.forward, () => {
      const ctx = this.context;
      ctx.fillStyle = "#625436";
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(196,174,113,0.6)";
      ctx.lineWidth = Math.max(1, this.dpr);
      ctx.stroke();
    });
  }

  drawBlackout(time) {
    if (this.blackoutStartTime === null || time < this.blackoutStartTime) return;
    const elapsed = time - this.blackoutStartTime;
    const remaining = this.blackoutEndTime - time;
    const fadeIn = 0.08;
    const fadeOut = 0.28;
    const opacity = clamp(Math.min(elapsed / fadeIn, remaining / fadeOut), 0, 1);
    if (this.flashlightOn) {
      const centerX = this.width / 2;
      const centerY = this.cameraHorizon + this.height * 0.16;
      const beam = this.context.createRadialGradient(
        centerX,
        centerY,
        this.width * 0.025,
        centerX,
        centerY,
        this.width * 0.38
      );
      beam.addColorStop(0, `rgba(0,0,0,${opacity * 0.2})`);
      beam.addColorStop(0.55, `rgba(0,0,0,${opacity * 0.58})`);
      beam.addColorStop(1, `rgba(0,0,0,${opacity})`);
      this.context.fillStyle = beam;
    } else {
      this.context.fillStyle = `rgba(0,0,0,${opacity})`;
    }
    this.context.fillRect(0, 0, this.width, this.height);
  }

  drawFlashlightHand() {
    if (!this.flashlightOn) return;
    const ctx = this.context;
    const scale = clamp(this.width / 1500, 0.65, 1.3);
    const x = this.width * 0.78;
    const y = this.height * 0.88;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.16);
    ctx.scale(scale, scale);
    const glow = ctx.createRadialGradient(-23, 9, 2, -23, 9, 46);
    glow.addColorStop(0, "rgba(255,231,157,0.55)");
    glow.addColorStop(1, "rgba(255,231,157,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(-70, -38, 90, 94);

    ctx.fillStyle = "#19170f";
    ctx.fillRect(-10, 1, 73, 16);
    ctx.fillRect(-24, -4, 17, 26);
    ctx.fillStyle = "#54472b";
    ctx.fillRect(5, 3, 5, 12);
    ctx.fillRect(52, 4, 7, 10);
    ctx.fillStyle = "#d8c17b";
    ctx.fillRect(-23, 0, 4, 18);
    ctx.fillStyle = "#fff0bc";
    ctx.fillRect(-21, 2, 2, 14);
    ctx.restore();
  }

  dispose() {
    this.resizeObserver.disconnect();
  }
}
