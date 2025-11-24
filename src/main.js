import { Game } from './Game.js';

// Wait for DOM load
document.addEventListener('DOMContentLoaded', () => {
    const game = new Game();
    window.game = game; // Expose for debugging
});
