from dataclasses import dataclass

@dataclass
class Contractor:
    name: str
    location: str
    certification: str
    source: str = "GAF"
