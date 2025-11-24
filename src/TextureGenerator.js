import * as THREE from 'three';

export function createSoccerBallTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Background (White)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 512, 256);

    // Pentagons (Black) - Simplified projection for UV mapping sphere
    // This isn't a perfect equirectangular map for a truncated icosahedron,
    // but it gives the "feeling" of a soccer ball when wrapped.

    ctx.fillStyle = '#000000';

    const drawPentagon = (x, y, radius) => {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
            const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
            const px = x + Math.cos(angle) * radius;
            const py = y + Math.sin(angle) * radius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
    };

    // Draw some patterns
    const r = 30;
    drawPentagon(128, 128, r);
    drawPentagon(384, 128, r);
    drawPentagon(256, 40, r);
    drawPentagon(256, 216, r);
    drawPentagon(0, 64, r);
    drawPentagon(0, 192, r);
    drawPentagon(512, 64, r);
    drawPentagon(512, 192, r);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
}

export function createFieldTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');

    // Grass Color
    ctx.fillStyle = '#2E8B57';
    ctx.fillRect(0, 0, 1024, 1024);

    // Add some noise/texture for grass
    ctx.fillStyle = '#228B22'; // Forest Green
    for(let i=0; i<5000; i++) {
        const x = Math.random() * 1024;
        const y = Math.random() * 1024;
        const w = Math.random() * 4;
        const h = Math.random() * 4;
        ctx.fillRect(x,y,w,h);
    }

    // Lines
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = 0.8;

    // We are mapping this to a 100x100 plane.
    // Let's assume the center (512, 512) is the penalty spot or center?
    // Actually the plane is just the ground.
    // Let's draw the goal box relative to one side.

    // In ThreeJS, we placed the goal at Z = -15. The ground is 100x100, centered at 0,0.
    // So Z goes from -50 to 50.
    // Goal is at -15.
    // Let's just draw a big box around the target area.

    // To make it align, we need to know the UV mapping.
    // PlaneGeometry UVs map 0..1 to the whole quad.

    // Center of texture (0.5, 0.5) is World (0,0).
    // Goal is at (0, -15).
    // World Scale = 100.
    // -15 in World = -0.15 in UV space (relative to center).
    // UV y = 0.5 + (-15 / 100) = 0.35. (Note: Texture Y usually goes bottom-up, ThreeJS Z goes "forward" which is usually -Z on screen... wait.)
    // Ground rotation x = -PI/2.
    // Plane local coords: X is world X. Y is world -Z (because rotated).
    // So Local Y increases as World Z decreases (goes into screen).

    // Goal is at Z = -15.
    // Plane is centered at 0. Extends to Z = -50 (Top of texture) to Z = 50 (Bottom of texture).
    // Wait, standard plane: Top is +Y (Local). Rotated -90deg X -> +Y Local points to -Z World.
    // So Top of Texture = -Z World.
    // Center = 0.
    // Goal Z = -15. This is "Up" in local coords (towards -Z).
    // 15 units "Up" from center.
    // Texture Height = 100 units.
    // 15 units = 15% of height.
    // Center Y = 512.
    // Goal Line Y = 512 - (15 / 50 * 512) ? No.
    // 100 units = 1024 pixels. 1 unit = 10.24 px.
    // Z = -15 is 15 units away from center towards the "top" (negative Z).
    // So pixel Y = 512 - (15 * 10.24) = 512 - 153 = 359.

    const scale = 10.24;
    const centerX = 512;
    const centerY = 512;

    const goalLineZ = -15;
    const goalLineY = centerY - (goalLineZ * scale); // Wait, if -Z is top, then Z=-15 is ABOVE center.
    // Texture coordinates: (0,0) is usually top-left in Canvas? Yes.
    // ThreeJS Plane: (0,1) is Top-Left?
    // Let's assume standard mapping.
    // We want to draw the penalty box at Z = -15.

    // Let's just draw a "Penalty Box" rectangle.
    // Width = 40m (approx). Depth = 16.5m.
    const boxWidth = 40 * scale;
    const boxDepth = 16.5 * scale;

    // Goal Line is at Z = -15.
    // Box extends from -15 towards 0 (Z increases).
    // So from Z=-15 to Z=1.5.

    // Canvas Y is inverted relative to World Z usually?
    // Let's just try to draw it relative to the visual center and see.
    // It's safer to draw a simple grid or circle to orient ourselves, but let's try the box.

    // Goal Line
    // ctx.strokeRect(centerX - boxWidth/2, goalLineY, boxWidth, boxDepth);
    // This is hard to get right without trial/error.

    // Simpler approach: Draw a generic "Football Field" pattern (stripes).
    ctx.fillStyle = '#3CB371'; // Medium Sea Green
    for(let y=0; y<1024; y+=100) {
        ctx.fillRect(0, y, 1024, 50);
    }

    // White lines
    ctx.strokeRect(50, 50, 924, 924); // Touch lines

    // Penalty box (Center Top)
    // Assuming Top of texture is the goal side.
    const goalY = 50;
    const pWidth = 400;
    const pHeight = 160;
    ctx.strokeRect(512 - pWidth/2, goalY, pWidth, pHeight);

    // Goal Area
    const gWidth = 180;
    const gHeight = 55;
    ctx.strokeRect(512 - gWidth/2, goalY, gWidth, gHeight);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1);
    return texture;
}
