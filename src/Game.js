import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { InputManager } from './InputManager.js';

export class Game {
    constructor() {
        this.initThree();
        this.initCannon();
        this.createObjects();
        this.addLights();

        this.inputManager = new InputManager(document.getElementById('game-container'), this.shootBall.bind(this));

        this.animate();

        window.addEventListener('resize', this.onWindowResize.bind(this));
    }

    initThree() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87CEEB);

        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
        this.camera.position.set(0, 1.6, 5); // Behind the ball

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        document.getElementById('game-container').appendChild(this.renderer.domElement);
    }

    initCannon() {
        this.world = new CANNON.World();
        this.world.gravity.set(0, -9.82, 0); // Earth gravity

        // Add post-step callback for Magnus Effect
        this.world.addEventListener('postStep', this.applyMagnusEffect.bind(this));

        // Materials
        this.groundMaterial = new CANNON.Material('ground');
        this.ballMaterial = new CANNON.Material('ball');
        this.postMaterial = new CANNON.Material('post');

        // Contact materials
        const ballGroundContact = new CANNON.ContactMaterial(this.ballMaterial, this.groundMaterial, {
            friction: 0.5,
            restitution: 0.7 // Bounciness
        });
        this.world.addContactMaterial(ballGroundContact);

        const ballPostContact = new CANNON.ContactMaterial(this.ballMaterial, this.postMaterial, {
            friction: 0.1,
            restitution: 0.8
        });
        this.world.addContactMaterial(ballPostContact);
    }

    createObjects() {
        // --- Ground ---
        const groundGeo = new THREE.PlaneGeometry(100, 100);
        const groundMat = new THREE.MeshStandardMaterial({ color: 0x2E8B57 }); // SeaGreen
        this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
        this.groundMesh.rotation.x = -Math.PI / 2;
        this.groundMesh.receiveShadow = true;
        this.scene.add(this.groundMesh);

        const groundShape = new CANNON.Plane();
        this.groundBody = new CANNON.Body({ mass: 0, material: this.groundMaterial });
        this.groundBody.addShape(groundShape);
        this.groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
        this.world.addBody(this.groundBody);

        // --- Goal ---
        this.createGoal();

        // --- Ball ---
        this.createBall();

        // --- Goalkeeper (Placeholder) ---
        this.createGoalkeeper();
    }

    createGoal() {
        // Goal dimensions
        const goalWidth = 7.32;
        const goalHeight = 2.44;
        const postRadius = 0.1;
        const goalZ = -15;

        // Posts (Visual + Physics)
        const postMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF });

        // Left Post
        this.createCylinder(postRadius, goalHeight, -goalWidth/2, goalHeight/2, goalZ, postMat, this.postMaterial);
        // Right Post
        this.createCylinder(postRadius, goalHeight, goalWidth/2, goalHeight/2, goalZ, postMat, this.postMaterial);
        // Crossbar
        this.createCylinder(postRadius, goalWidth, 0, goalHeight, goalZ, postMat, this.postMaterial, true);
    }

    createCylinder(radius, length, x, y, z, threeMat, cannonMat, horizontal = false) {
        // Three.js
        const geo = new THREE.CylinderGeometry(radius, radius, length, 16);
        const mesh = new THREE.Mesh(geo, threeMat);
        mesh.castShadow = true;
        mesh.position.set(x, y, z);
        if (horizontal) mesh.rotation.z = Math.PI / 2;
        this.scene.add(mesh);

        // Cannon.js
        const shape = new CANNON.Cylinder(radius, radius, length, 16);
        const body = new CANNON.Body({ mass: 0, material: cannonMat });
        // Cannon cylinder is oriented along Z axis by default? No, Y axis.
        // We need to align physics body rotation with mesh.
        if (horizontal) {
             const q = new CANNON.Quaternion();
             q.setFromAxisAngle(new CANNON.Vec3(0,0,1), Math.PI/2);
             body.addShape(shape, new CANNON.Vec3(0,0,0), q);
        } else {
             body.addShape(shape);
        }
        body.position.set(x, y, z);
        this.world.addBody(body);
    }

    createBall() {
        const radius = 0.22; // Standard football radius (approx)

        // Visual
        const geo = new THREE.SphereGeometry(radius, 32, 32);
        const mat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF }); // White for now
        this.ballMesh = new THREE.Mesh(geo, mat);
        this.ballMesh.castShadow = true;
        this.scene.add(this.ballMesh);

        // Physics
        const shape = new CANNON.Sphere(radius);
        this.ballBody = new CANNON.Body({
            mass: 0.45, // 450g
            material: this.ballMaterial,
            position: new CANNON.Vec3(0, radius + 0.1, 0) // Start slightly above ground
        });
        this.ballBody.linearDamping = 0.1; // Lower drag for better flight
        this.ballBody.angularDamping = 0.1;
        this.ballBody.addShape(shape);
        this.world.addBody(this.ballBody);

        // Prepare for resetting
        this.initialBallPos = new CANNON.Vec3(0, radius + 0.1, 0);

        // Score
        this.score = 0;
        this.scoreElement = document.getElementById('score');
    }

    shootBall(data) {
        console.log("Shoot Data:", data);

        // Reset velocities
        this.ballBody.velocity.set(0,0,0);
        this.ballBody.angularVelocity.set(0,0,0);
        this.ballBody.position.copy(this.initialBallPos);

        // Reset Keeper
        this.keeperBody.position.x = 0;
        this.keeperState.isReacting = false;
        this.keeperState.reactionTimer = 0;

        // Calculate Impulse Vector
        // data.x is L/R direction (-0.5 to 0.5 approx)
        // data.y is Power/Height (0 to 1 approx)
        // data.speed is px/ms (e.g. 1 to 5)

        const powerScale = 15;
        const forwardForce = data.speed * powerScale;

        // X: Left/Right based on swipe direction
        // Y: Up based on swipe verticality + slight arc
        // Z: Forward (Negative Z)

        const forceX = data.x * forwardForce * 0.8;
        const forceY = data.y * forwardForce * 0.5 + 2; // Ensure some lift
        const forceZ = -forwardForce;

        const impulse = new CANNON.Vec3(forceX, forceY, forceZ);
        this.ballBody.applyImpulse(impulse, this.ballBody.position);

        // Apply Spin (Angular Velocity)
        // data.curve is roughly -20 to 20? Need to tune.
        // Spin around Y axis affects curve? No, Magnus effect works via cross product.
        // Top spin (X-axis) -> dips down
        // Side spin (Y-axis) -> curves L/R

        // If curve > 0 (Right curve), we need counter-clockwise spin around Y?
        // Actually, Magnus force F = S x V.
        // If V is Forward (-Z), and we want F to Right (+X).
        // V = (0, 0, -1). F = (1, 0, 0).
        // S x (0,0,-1) = (1,0,0) -> S needs component in +Y ?
        // (0, 1, 0) x (0, 0, -1) = (-1, 0, 0) -> Left force.
        // So for Right Curve (+X force), we need -Y spin (Clockwise).

        const spinY = -data.curve * 10; // Tuning factor

        // Add some top spin for dip (optional)
        const spinX = 5;

        this.ballBody.angularVelocity.set(spinX, spinY, 0);
    }

    createGoalkeeper() {
        // Placeholder: A red capsule/box
        const width = 1;
        const height = 1.8;
        const depth = 0.5;

        // Visual
        const geo = new THREE.BoxGeometry(width, height, depth);
        const mat = new THREE.MeshStandardMaterial({ color: 0xFF0000 });
        this.keeperMesh = new THREE.Mesh(geo, mat);
        this.keeperMesh.castShadow = true;
        this.keeperMesh.position.set(0, height/2, -14.5); // Slightly in front of goal line (-15)
        this.scene.add(this.keeperMesh);

        // Physics (Kinematic because we control its position directly)
        const shape = new CANNON.Box(new CANNON.Vec3(width/2, height/2, depth/2));
        this.keeperBody = new CANNON.Body({
            mass: 0, // Static/Kinematic
            type: CANNON.Body.KINEMATIC,
            position: new CANNON.Vec3(0, height/2, -14.5)
        });
        this.keeperBody.addShape(shape);
        this.world.addBody(this.keeperBody);

        // AI State
        this.keeperState = {
            startPos: new CANNON.Vec3(0, height/2, -14.5),
            targetX: 0,
            reactionTime: 0.3, // seconds
            reactionTimer: 0,
            isReacting: false,
            speed: 5 // m/s
        };
    }

    updateGoalkeeper(dt) {
        // Simple AI: Predict ball x-position at goal z-plane

        // Check if ball is moving towards goal
        if (this.ballBody.velocity.z < -1) {
            if (!this.keeperState.isReacting) {
                this.keeperState.reactionTimer += dt;
                if (this.keeperState.reactionTimer > this.keeperState.reactionTime) {
                    this.keeperState.isReacting = true;

                    // Predict Intersection
                    // z = -15 (Goal line)
                    // t = (z_goal - z_ball) / v_z
                    const zGoal = -15;
                    const t = (zGoal - this.ballBody.position.z) / this.ballBody.velocity.z;

                    if (t > 0 && t < 2) {
                        // x_target = x_ball + v_x * t
                        // (Ignoring drag/curve for simple prediction to simulate error/imperfection)
                        let predX = this.ballBody.position.x + this.ballBody.velocity.x * t;

                        // Clamp to goal width
                        const goalHalfWidth = 3.66; // 7.32 / 2
                        if (predX > goalHalfWidth) predX = goalHalfWidth;
                        if (predX < -goalHalfWidth) predX = -goalHalfWidth;

                        this.keeperState.targetX = predX;
                    }
                }
            }
        } else {
            // Reset logic when ball stops or is reset
            this.keeperState.isReacting = false;
            this.keeperState.reactionTimer = 0;
            this.keeperState.targetX = 0;
        }

        // Move Keeper
        const currentX = this.keeperBody.position.x;
        const targetX = this.keeperState.targetX;

        if (Math.abs(targetX - currentX) > 0.1) {
            const direction = Math.sign(targetX - currentX);
            const moveStep = this.keeperState.speed * dt * direction;

            // Don't overshoot
            if (Math.abs(moveStep) > Math.abs(targetX - currentX)) {
                this.keeperBody.position.x = targetX;
            } else {
                this.keeperBody.position.x += moveStep;
            }
        } else {
            // Jump/Dive logic could go here
        }
    }

    addLights() {
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
        this.scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 1);
        dirLight.position.set(10, 20, 10);
        dirLight.castShadow = true;
        dirLight.shadow.camera.left = -20;
        dirLight.shadow.camera.right = 20;
        dirLight.shadow.camera.top = 20;
        dirLight.shadow.camera.bottom = -20;
        this.scene.add(dirLight);
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    applyMagnusEffect() {
        // F_magnus = S (Lift coefficient) * (w x v)
        // We can approximate this.

        const body = this.ballBody;
        const velocity = body.velocity;
        const angularVelocity = body.angularVelocity;

        // Only apply if moving fast enough
        if (velocity.length() < 0.5) return;

        const v = new CANNON.Vec3();
        velocity.copy(v);

        const w = new CANNON.Vec3();
        angularVelocity.copy(w);

        // Cross product: w x v
        const cross = new CANNON.Vec3();
        w.cross(v, cross);

        // Scale factor (Lift Coefficient) - Needs tuning
        const liftCoeff = 0.02;

        cross.scale(liftCoeff, cross);

        // Apply force
        body.applyForce(cross, body.position);
    }

    checkGoal() {
        // Simple goal detection: Ball inside goal box
        // Goal Z = -15
        // Goal Width = 7.32 (X: -3.66 to 3.66)
        // Goal Height = 2.44 (Y: 0 to 2.44)

        const pos = this.ballBody.position;

        if (pos.z < -15 && pos.z > -16) {
            if (pos.x > -3.66 && pos.x < 3.66 && pos.y < 2.44 && pos.y > 0) {
                // GOAL!
                // Debounce using state or just increment and reset
                // For now, let's just check if it crossed the line recently
                // We'll add a flag 'isGoal' to avoid multiple counts per shot
                if (!this.isGoal) {
                    this.isGoal = true;
                    this.score++;
                    this.scoreElement.innerText = this.score;
                    console.log("GOAL!");

                    // Visual Feedback
                    const flash = document.createElement('div');
                    flash.style.position = 'absolute';
                    flash.style.top = '20%';
                    flash.style.width = '100%';
                    flash.style.textAlign = 'center';
                    flash.style.fontSize = '80px';
                    flash.style.color = 'yellow';
                    flash.style.fontWeight = 'bold';
                    flash.style.textShadow = '2px 2px 4px black';
                    flash.style.innerText = 'GOAL!!!';
                    document.body.appendChild(flash);
                    setTimeout(() => flash.remove(), 1000);
                }
            }
        }

        // Reset flag if ball is back at start (approx)
        if (pos.z > -1) {
            this.isGoal = false;
        }
    }

    animate() {
        requestAnimationFrame(this.animate.bind(this));

        const timeStep = 1 / 60;
        this.world.step(timeStep);

        this.updateGoalkeeper(timeStep);
        this.checkGoal();

        // Sync visual meshes with physics bodies
        this.ballMesh.position.copy(this.ballBody.position);
        this.ballMesh.quaternion.copy(this.ballBody.quaternion);

        this.keeperMesh.position.copy(this.keeperBody.position);
        this.keeperMesh.quaternion.copy(this.keeperBody.quaternion);

        this.renderer.render(this.scene, this.camera);
    }
}
