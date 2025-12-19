from http_client import HttpClient
from gaf_extractor import GAFExtractor
from storage.json_repository import JSONContractorRepository
import json
from settings import (
    ZIP_CODE,
    DISTANCE,
)

def main():

    extractor = GAFExtractor()
    repository = JSONContractorRepository("data/contractors.json")
    OUTPUT_FILE = "/Users/anushkaagrawal/Desktop/instalily-onsite/public/contractors.json"

    contractors = extractor.fetch_contractors(ZIP_CODE, DISTANCE)
    #print(contractors)
    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(contractors, f, indent=2, ensure_ascii=False)

    print(f"Saved {len(contractors)} contractors")

if __name__ == "__main__":
    main()
