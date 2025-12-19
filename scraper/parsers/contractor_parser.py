from bs4 import BeautifulSoup

def parse_contractors(html):
    soup = BeautifulSoup(html, "html.parser")
    contractors = []

    # Select all contractor cards
    for card in soup.select("ul.contractor-listing__results > li > article"):
        # Grab all text inside the card
        contractor_text = card.get_text(separator="\n", strip=True)
        contractors.append({"content": contractor_text})

    return contractors
