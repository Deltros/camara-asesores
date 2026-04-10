import unicodedata
import re
from rapidfuzz import fuzz


def normalize_name(name: str) -> str:
    """Lowercase, remove accents, remove punctuation, collapse spaces."""
    if not name:
        return ""
    # Remove accents
    name = unicodedata.normalize("NFKD", name)
    name = "".join(c for c in name if not unicodedata.combining(c))
    # Lowercase
    name = name.lower()
    # Remove punctuation (keep spaces and alphanumeric)
    name = re.sub(r"[^\w\s]", " ", name)
    # Collapse spaces
    name = re.sub(r"\s+", " ", name).strip()
    return name


def find_matching_entity(name: str, existing_normalized: list[str], threshold: int = 82) -> str | None:
    """
    Find the best matching normalized name from existing_normalized using fuzzy matching.
    Returns the matching normalized name or None if no match above threshold.
    Uses WRatio which handles abbreviations better than simple ratio.
    """
    normalized = normalize_name(name)
    if not normalized:
        return None

    best_score = 0
    best_match = None

    for existing in existing_normalized:
        score = fuzz.WRatio(normalized, existing)
        if score > best_score and score >= threshold:
            best_score = score
            best_match = existing

    return best_match
