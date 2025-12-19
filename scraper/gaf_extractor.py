from abc import ABC, abstractmethod
from typing import List, Dict
from playwright.sync_api import sync_playwright
import time
import json

# ------------------------------
# Repository Interface
# ------------------------------
class ContractorRepository(ABC):
    @abstractmethod
    def save_many(self, contractors: List[Dict]) -> None:
        pass

    @abstractmethod
    def load_all(self) -> List[Dict]:
        pass


# ------------------------------
# Simple JSON File Repository
# ------------------------------
class JsonContractorRepository(ContractorRepository):
    def __init__(self, filename: str):
        self.filename = filename

    def load_all(self) -> List[Dict]:
        try:
            with open(self.filename, "r") as f:
                return json.load(f)
        except FileNotFoundError:
            return []


# ------------------------------
# GAF Scraper
# ------------------------------
class GAFExtractor:
    def fetch_contractors(self, zip_code: str, distance: int) -> List[Dict]:
        url = f"https://www.gaf.com/en-us/roofing-contractors/residential?distance={distance}&zipCode={zip_code}"
        contractors = []

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=False)
            page = browser.new_page()
            page.goto(url, wait_until="load", timeout=60000)

            # Wait for the results container
            page.wait_for_selector("ul.contractor-listing__results", timeout=30000)
            cards = page.query_selector_all("ul.contractor-listing__results > li > article")

            previous_count=len(cards)
            pg = 0
            while pg < 9:
              # Scroll to bottom to trigger lazy loading
              page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
              time.sleep(2)  # wait for new cards to render

              # Click "Load More" button if visible
              button = page.query_selector("button.pagination__next")
              if button:
                  try:
                      page.evaluate("(btn) => btn.click()", button)  # force click
                      pg += 1
                      time.sleep(2)  # wait for new cards
                  except:
                      break
              else:
                  break

              # Count current cards
              cards += page.query_selector_all("ul.contractor-listing__results > li > article")
              print(f"Current cards: {len(cards)}")
            
              # Stop if no new cards appear after scrolling + loading more
              if len(cards) == previous_count:
                  break
              previous_count = len(cards)

            # Grab final cards
            
            print(f"Found {len(cards)} contractor cards")

            for card in cards:
                contractors.append({
                    "content": card.inner_text().strip()
                })

            browser.close()

        return contractors


# ------------------------------
# Main script
# ------------------------------
def main():
    ZIP_CODE = "10013"
    DISTANCE = 25
    OUTPUT_FILE = "contractors.json"

    extractor = GAFExtractor()
    repository = JsonContractorRepository(OUTPUT_FILE)

    contractors = extractor.fetch_contractors(ZIP_CODE, DISTANCE)
    repository.save_many(contractors)

    print(f"Saved {len(contractors)} contractors to {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
