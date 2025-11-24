import * as THREE from 'three';

export class InputManager {
    constructor(domElement, onShoot) {
        this.domElement = domElement;
        this.onShoot = onShoot; // Callback when swipe is complete

        this.isSwiping = false;
        this.points = []; // Store swipe path points {x, y, time}

        // Bind events
        this.domElement.addEventListener('touchstart', this.onTouchStart.bind(this), { passive: false });
        this.domElement.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false });
        this.domElement.addEventListener('touchend', this.onTouchEnd.bind(this));

        // Mouse support for testing
        this.domElement.addEventListener('mousedown', this.onMouseDown.bind(this));
        this.domElement.addEventListener('mousemove', this.onMouseMove.bind(this));
        this.domElement.addEventListener('mouseup', this.onMouseUp.bind(this));
    }

    getPoint(event) {
        if (event.touches && event.touches.length > 0) {
            return {
                x: event.touches[0].clientX,
                y: event.touches[0].clientY,
                time: Date.now()
            };
        } else {
            return {
                x: event.clientX,
                y: event.clientY,
                time: Date.now()
            };
        }
    }

    startSwipe(event) {
        this.isSwiping = true;
        this.points = [this.getPoint(event)];
    }

    moveSwipe(event) {
        if (!this.isSwiping) return;
        event.preventDefault(); // Prevent scrolling
        this.points.push(this.getPoint(event));

        if (this.onMove) this.onMove(this.points);
    }

    endSwipe(event) {
        if (!this.isSwiping) return;
        this.isSwiping = false;

        if (this.onEnd) this.onEnd();

        // Analyze swipe
        if (this.points.length < 3) return; // Too short, allow faster inputs

        const start = this.points[0];
        const end = this.points[this.points.length - 1];

        const dx = end.x - start.x;
        const dy = end.y - start.y;

        const distance = Math.sqrt(dx*dx + dy*dy);

        // Minimum distance to count as a shot (avoid taps)
        if (distance < 50) return;

        // Note: 'start' and 'end' were already defined above.
        // Removing redeclaration to fix "Identifier 'start' has already been declared" error.

        // dy is already calculated above.

        // We expect an upward swipe for shooting (dy should be negative)
        if (dy > 0) return;

        const dt = end.time - start.time;
        // distance already calculated
        const speed = distance / dt; // Pixels per ms

        // Calculate vector direction (normalized)
        // In 3D world:
        // Screen X -> World X (approx)
        // Screen -Y -> World -Z (Forward)
        // Speed -> Power

        // Curve detection: Calculate deviation from straight line
        // Simple heuristic: Average X-velocity vs initial X-velocity?
        // Or just the difference in X between start/mid/end.

        // Let's try a simple "curvature" measure:
        // The difference between the final vector angle and the initial vector angle?
        // Or just the "X offset" at the peak?

        let curve = 0;
        // Simplest "spin" detection:
        // If swipe curves left, ball spins (curves) left.
        // We can look at the midpoint.
        const mid = this.points[Math.floor(this.points.length / 2)];
        const expectedMidX = start.x + (end.x - start.x) * 0.5;
        const deviation = mid.x - expectedMidX; // +ve means curved to right, -ve means curved to left

        // Map deviation to spin
        curve = deviation * -0.1; // Scale factor

        // Normalize inputs for the game
        const width = window.innerWidth;
        const height = window.innerHeight;

        const normalizedX = dx / width;
        const normalizedY = -dy / height; // Positive up

        const shootData = {
            x: normalizedX, // Direction L/R
            y: normalizedY, // Power/Height component
            speed: speed,
            curve: curve
        };

        this.onShoot(shootData);
    }

    // Touch Handlers
    onTouchStart(e) { this.startSwipe(e); }
    onTouchMove(e) { this.moveSwipe(e); }
    onTouchEnd(e) { this.endSwipe(e); }

    // Mouse Handlers
    onMouseDown(e) { this.startSwipe(e); }
    onMouseMove(e) { this.moveSwipe(e); }
    onMouseUp(e) { this.endSwipe(e); }
}
