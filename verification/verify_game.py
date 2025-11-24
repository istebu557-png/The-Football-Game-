from playwright.sync_api import sync_playwright, expect
import time

def verify_game(page):
    # Go to the local dev server
    page.goto("http://localhost:5173")

    # Wait for canvas to load
    page.wait_for_selector("canvas")

    # Simulate a swipe to shoot
    # Center bottom to Center top (Straight shot)
    width = page.viewport_size['width']
    height = page.viewport_size['height']

    start_x = width / 2
    start_y = height * 0.8
    end_x = width / 2
    end_y = height * 0.2

    page.mouse.move(start_x, start_y)
    page.mouse.down()
    # Move slightly to simulate drag
    steps = 10
    for i in range(steps):
        x = start_x + (end_x - start_x) * (i / steps)
        y = start_y + (end_y - start_y) * (i / steps)
        page.mouse.move(x, y)
        time.sleep(0.01)

    page.mouse.move(end_x, end_y)
    page.mouse.up()

    # Wait for ball to travel
    time.sleep(2)

    # Take screenshot
    page.screenshot(path="/app/verification/game_shot.png")
    print("Screenshot taken at /app/verification/game_shot.png")

if __name__ == "__main__":
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        try:
            verify_game(page)
        except Exception as e:
            print(f"Error: {e}")
        finally:
            browser.close()
