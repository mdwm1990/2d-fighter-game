const canvas = document.querySelector("#arena");
const ctx = canvas.getContext("2d");
const statusLine = document.querySelector("#asset-status");
const roundMessage = document.querySelector("#round-message");

const fighters = {
  luffy: {
    name: "Luffy",
    src: "assets/luffy-sprites.png",
    frame: { x: 0, y: 0, width: 36, height: 60, step: 37, count: 7 },
    tint: "#ed6c4a",
  },
  zoro: {
    name: "Zoro",
    src: "assets/zoro-sprites.png",
    frame: { x: 17, y: 0, width: 31, height: 62, step: 31, count: 7 },
    tint: "#5b9b66",
  },
  rockLee: {
    name: "Rock Lee",
    src: "assets/rock-lee-sprites.gif",
    frame: { x: 17, y: 0, width: 47, height: 66, step: 48, count: 6 },
    tint: "#31a88c",
    colorKey: true,
  },
};

const sheets = {};
const keys = new Set();
const floorY = 423;
const gravity = 1450;
let playerKey = "luffy";
let cpuKey = "rockLee";
let lastTime = 0;
let elapsed = 0;
let roundTime = 60;
let roundOver = false;
let player;
let cpu;

function prepareSheet(image, removeBackground) {
  const sheet = document.createElement("canvas");
  sheet.width = image.naturalWidth;
  sheet.height = image.naturalHeight;
  const sheetContext = sheet.getContext("2d", { willReadFrequently: true });
  sheetContext.drawImage(image, 0, 0);

  if (removeBackground) {
    const pixels = sheetContext.getImageData(0, 0, sheet.width, sheet.height);
    const { data } = pixels;
    const red = data[0];
    const green = data[1];
    const blue = data[2];
    for (let i = 0; i < data.length; i += 4) {
      if (
        data[i + 3] < 16 ||
        (Math.abs(data[i] - red) < 20 &&
          Math.abs(data[i + 1] - green) < 20 &&
          Math.abs(data[i + 2] - blue) < 20)
      ) {
        data[i + 3] = 0;
      }
    }
    sheetContext.putImageData(pixels, 0, 0);
  }

  return sheet;
}

function loadSheets() {
  for (const [key, fighter] of Object.entries(fighters)) {
    const image = new Image();
    image.onload = () => {
      sheets[key] = prepareSheet(image, fighter.colorKey);
      if (Object.keys(sheets).length === Object.keys(fighters).length) {
        statusLine.textContent = "";
      }
    };
    image.onerror = () => {
      statusLine.textContent = `Could not load ${fighter.name}'s sprite sheet. Check the assets folder.`;
    };
    image.src = fighter.src;
  }
}

function createFighter(key, x, facing, isCpu = false) {
  return {
    key,
    x,
    y: floorY,
    vx: 0,
    vy: 0,
    facing,
    health: 100,
    attackTimer: 0,
    attackCooldown: 0,
    hitFlash: 0,
    walkTime: 0,
    isCpu,
    cpuThink: 0,
  };
}

function startRound() {
  player = createFighter(playerKey, 260, 1);
  cpu = createFighter(cpuKey, 700, -1, true);
  roundTime = 60;
  elapsed = 0;
  roundOver = false;
  roundMessage.textContent = "";
  updateHud();
}

function updateHud() {
  document.querySelector("#player-name").textContent = fighters[playerKey].name;
  document.querySelector("#cpu-name").textContent = fighters[cpuKey].name;
  document.querySelector("#player-health").style.width = `${player.health}%`;
  document.querySelector("#cpu-health").style.width = `${cpu.health}%`;
  document.querySelector("#timer").textContent = Math.ceil(roundTime);
}

function attack(attacker, damage, reach, duration) {
  if (attacker.attackCooldown > 0 || roundOver) return;
  attacker.attackTimer = duration;
  attacker.attackCooldown = duration + 0.2;

  const defender = attacker === player ? cpu : player;
  const distance = Math.abs((attacker.x + 30) - (defender.x + 30));
  const inFront = (defender.x - attacker.x) * attacker.facing > -12;
  if (distance <= reach && inFront && Math.abs(attacker.y - defender.y) < 48) {
    defender.health = Math.max(0, defender.health - damage);
    defender.hitFlash = 0.17;
    defender.x += attacker.facing * 17;
  }
}

function updateFighter(fighter, dt) {
  fighter.attackTimer = Math.max(0, fighter.attackTimer - dt);
  fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
  fighter.hitFlash = Math.max(0, fighter.hitFlash - dt);

  if (fighter.isCpu) {
    const distance = player.x - fighter.x;
    fighter.facing = distance < 0 ? -1 : 1;
    fighter.cpuThink -= dt;
    if (Math.abs(distance) > 85) {
      fighter.vx = Math.sign(distance) * 112;
    } else {
      fighter.vx = 0;
      if (fighter.cpuThink <= 0) {
        attack(fighter, 7, 86, 0.3);
        fighter.cpuThink = 0.7 + Math.random() * 0.55;
      }
    }
  } else {
    const left = keys.has("a") || keys.has("arrowleft");
    const right = keys.has("d") || keys.has("arrowright");
    fighter.vx = (right ? 1 : 0) - (left ? 1 : 0);
    fighter.vx *= 205;
    if (fighter.vx !== 0) fighter.facing = Math.sign(fighter.vx);
  }

  fighter.x += fighter.vx * dt;
  fighter.x = Math.max(45, Math.min(canvas.width - 85, fighter.x));
  fighter.y += fighter.vy * dt;
  fighter.vy += gravity * dt;
  if (fighter.y >= floorY) {
    fighter.y = floorY;
    fighter.vy = 0;
  }
  if (Math.abs(fighter.vx) > 1) fighter.walkTime += dt;
}

function update(dt) {
  if (roundOver) return;

  elapsed += dt;
  roundTime = Math.max(0, 60 - elapsed);

  if (keys.has("w") || keys.has("arrowup")) {
    if (player.y >= floorY) {
      player.vy = -570;
      keys.delete("w");
      keys.delete("arrowup");
    }
  }
  if (keys.has("j")) {
    attack(player, 10, 102, 0.28);
    keys.delete("j");
  }
  if (keys.has("k")) {
    attack(player, 17, 142, 0.46);
    keys.delete("k");
  }

  updateFighter(player, dt);
  updateFighter(cpu, dt);

  if (player.health === 0 || cpu.health === 0 || roundTime === 0) {
    roundOver = true;
    if (player.health === cpu.health) {
      roundMessage.textContent = "DRAW!";
    } else {
      roundMessage.textContent = player.health > cpu.health ? "YOU WIN!" : "CPU WINS!";
    }
  }
  updateHud();
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#467fc0");
  sky.addColorStop(0.58, "#f19a81");
  sky.addColorStop(0.59, "#28547a");
  sky.addColorStop(1, "#142d50");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(255, 224, 160, .92)";
  ctx.beginPath();
  ctx.arc(760, 150, 55, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 239, 191, .24)";
  ctx.fillRect(0, 292, canvas.width, 3);
  ctx.fillStyle = "#1c3e62";
  ctx.beginPath();
  ctx.moveTo(0, 346);
  ctx.lineTo(112, 316);
  ctx.lineTo(210, 351);
  ctx.lineTo(356, 309);
  ctx.lineTo(482, 350);
  ctx.lineTo(634, 319);
  ctx.lineTo(789, 349);
  ctx.lineTo(960, 310);
  ctx.lineTo(960, 423);
  ctx.lineTo(0, 423);
  ctx.fill();

  ctx.fillStyle = "#563b58";
  ctx.fillRect(0, floorY, canvas.width, canvas.height - floorY);
  ctx.fillStyle = "#9c6a5a";
  ctx.fillRect(0, floorY, canvas.width, 12);
  ctx.fillStyle = "rgba(255, 217, 168, .18)";
  for (let x = 0; x < canvas.width; x += 72) {
    ctx.fillRect(x, floorY + 28, 38, 4);
  }
}

function drawFighter(fighter) {
  const definition = fighters[fighter.key];
  const sheet = sheets[fighter.key];
  const moving = Math.abs(fighter.vx) > 1;
  const frameIndex = fighter.attackTimer > 0
    ? Math.min(5, definition.frame.count - 1)
    : moving
      ? 1 + Math.floor(fighter.walkTime * 8) % Math.min(3, definition.frame.count - 1)
      : 0;
  const sourceX = definition.frame.x + frameIndex * definition.frame.step;
  const { y: sourceY, width: sourceWidth, height: sourceHeight } = definition.frame;
  const scale = 2.65;
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const drawX = fighter.x - drawWidth / 2;
  const drawY = fighter.y - drawHeight;

  ctx.fillStyle = "rgba(20, 19, 38, .36)";
  ctx.beginPath();
  ctx.ellipse(fighter.x, floorY + 3, 37, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (sheet) {
    ctx.save();
    if (fighter.hitFlash > 0) ctx.globalAlpha = 0.55;
    if (fighter.facing < 0) {
      ctx.translate(fighter.x * 2, 0);
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      sheet,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      drawX,
      drawY,
      drawWidth,
      drawHeight,
    );
    ctx.restore();
  } else {
    ctx.fillStyle = definition.tint;
    ctx.fillRect(fighter.x - 26, fighter.y - 94, 52, 94);
    ctx.fillStyle = "#fff1ce";
    ctx.beginPath();
    ctx.arc(fighter.x, fighter.y - 105, 23, 0, Math.PI * 2);
    ctx.fill();
  }

  if (fighter.attackTimer > 0) {
    const armStart = fighter.x + fighter.facing * 20;
    ctx.strokeStyle = fighter.key === "luffy" ? "#ffe39b" : "#c8f6ff";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(armStart, fighter.y - 70);
    ctx.lineTo(armStart + fighter.facing * (fighter.attackTimer > 0.32 ? 88 : 56), fighter.y - 77);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 236, 164, .6)";
    ctx.beginPath();
    ctx.arc(armStart + fighter.facing * 82, fighter.y - 77, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "rgba(15, 17, 39, .72)";
  ctx.font = "800 12px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(definition.name, fighter.x, fighter.y - drawHeight - 8);
}

function render() {
  drawBackground();
  drawFighter(player);
  drawFighter(cpu);
}

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.04);
  lastTime = time;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowleft", "arrowright", "arrowup", " "].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === "r") startRound();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

document.querySelector("#restart").addEventListener("click", startRound);
document.querySelectorAll(".fighter-button").forEach((button) => {
  button.addEventListener("click", () => {
    playerKey = button.dataset.fighter;
    cpuKey = Object.keys(fighters).find((key) => key !== playerKey);
    document.querySelectorAll(".fighter-button").forEach((item) => {
      item.classList.toggle("selected", item === button);
    });
    startRound();
  });
});

loadSheets();
startRound();
requestAnimationFrame(loop);
