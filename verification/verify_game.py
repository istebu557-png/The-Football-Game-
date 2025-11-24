from playwright.sync_api import sync_playwright, expect
import time

def verify_game(page):
    # Capture console logs
    page.on("console", lambda msg: print(f"Console: {msg.text}"))
    page.on("pageerror", lambda exc: print(f"Page Error: {exc}"))

    # Go to the local dev server
    page.goto("http://localhost:5173")

    # Wait for canvas to load
    try:
        page.wait_for_selector("canvas", timeout=5000)
    except Exception as e:
        print("Canvas not found. Checking body content...")
        print(page.content())
        raise e

    # Simulate a swipe to shoot
    width = page.viewport_size['width']
    height = page.viewport_size['height']

    start_x = width / 2
    start_y = height * 0.8
    end_x = width / 2
    end_y = height * 0.2

    # Perform swipe
    page.mouse.move(start_x, start_y)
    page.mouse.down()
    time.sleep(0.1)

    # Draw visuals should appear now?

    steps = 10
    for i in range(steps):
        x = start_x + (end_x - start_x) * (i / steps)
        y = start_y + (end_y - start_y) * (i / steps)
        page.mouse.move(x, y)
        time.sleep(0.02)

    page.mouse.move(end_x, end_y)
    page.mouse.up()

    # Wait for ball to travel
    time.sleep(2)

    # Take screenshot
    page.screenshot(path="/app/verification/game_shot_v2.png")
    print("Screenshot taken at /app/verification/game_shot_v2.png")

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
